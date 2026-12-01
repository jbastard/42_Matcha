import { execFileSync } from 'node:child_process';
import { argv, exit } from 'node:process';
import { fileURLToPath } from 'node:url';

export type Finding = { rule: string; line: number; statement: string };

const MIGRATIONS_DIR = 'server/migrations';

const STATEMENT_RULES: { rule: string; pattern: RegExp }[] = [
  { rule: 'DROP', pattern: /\bDROP\b/i },
  { rule: 'RENAME', pattern: /\bRENAME\b/i },
  {
    rule: 'ALTER ... TYPE',
    pattern: /\bALTER\s+(?:COLUMN\s+)?(?!TABLE\b)(?:"[^"]*"|\w+)\s+(?:SET\s+DATA\s+)?TYPE\b/i,
  },
  { rule: 'SET NOT NULL', pattern: /\bSET\s+NOT\s+NULL\b/i },
];

function mask(sql: string): string {
  let out = '';
  let i = 0;
  while (i < sql.length) {
    const two = sql.slice(i, i + 2);
    let end: number;
    if (two === '--') {
      end = sql.indexOf('\n', i);
      end = end === -1 ? sql.length : end;
    } else if (two === '/*') {
      end = sql.indexOf('*/', i + 2);
      end = end === -1 ? sql.length : end + 2;
    } else if (sql[i] === "'" || sql[i] === '"') {
      const quote = sql[i];
      end = i + 1;
      while (end < sql.length) {
        if (sql[end] === quote && sql[end + 1] === quote) end += 2;
        else if (sql[end] === quote) break;
        else end += 1;
      }
      end = Math.min(end + 1, sql.length);
      const inner = sql.slice(i + 1, end - 1).replace(/[^\n]/g, 'x');
      out += quote + inner + (end - 1 > i ? sql[end - 1] : '');
      i = end;
      continue;
    } else {
      out += sql[i];
      i += 1;
      continue;
    }
    out += sql.slice(i, end).replace(/[^\n]/g, ' ');
    i = end;
  }
  return out;
}

function topLevelClauses(statement: string): string[] {
  const clauses: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < statement.length; i += 1) {
    if (statement[i] === '(') depth += 1;
    else if (statement[i] === ')') depth -= 1;
    else if (statement[i] === ',' && depth === 0) {
      clauses.push(statement.slice(start, i));
      start = i + 1;
    }
  }
  clauses.push(statement.slice(start));
  return clauses;
}

function addsNotNullWithoutDefault(statement: string): boolean {
  if (!/^\s*ALTER\s+TABLE\b/i.test(statement)) return false;
  return topLevelClauses(statement).some(
    (clause) => /\bADD\b/i.test(clause) && /\bNOT\s+NULL\b/i.test(clause) && !/\bDEFAULT\b/i.test(clause),
  );
}

export function findDestructiveOperations(sql: string): Finding[] {
  const masked = mask(sql);
  const findings: Finding[] = [];
  let offset = 0;
  for (const statement of masked.split(';')) {
    const start = offset + (statement.length - statement.trimStart().length);
    offset += statement.length + 1;
    if (statement.trim() === '') continue;
    const line = sql.slice(0, start).split('\n').length;
    const text = sql.slice(start, start + statement.trim().length).replace(/\s+/g, ' ');
    const rules = STATEMENT_RULES.filter(({ pattern }) => pattern.test(statement)).map(({ rule }) => rule);
    if (addsNotNullWithoutDefault(statement)) rules.push('ADD ... NOT NULL without DEFAULT');
    for (const rule of rules) findings.push({ rule, line, statement: text });
  }
  return findings;
}

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' });
}

function migrationsSince(ref: string | undefined): string[] {
  const listing = ref
    ? git('diff', '--name-only', '--diff-filter=A', ref, 'HEAD', '--', MIGRATIONS_DIR)
    : git('ls-tree', '-r', '--name-only', 'HEAD', '--', MIGRATIONS_DIR);
  return listing
    .split('\n')
    .filter((path) => path.endsWith('.sql'))
    .sort();
}

function report(ref: string | undefined): string {
  const files = migrationsSince(ref);
  if (files.length === 0) return ref ? `No migration added since ${ref}.` : `No migration in ${MIGRATIONS_DIR}.`;
  return files
    .map((path) => {
      const findings = findDestructiveOperations(git('show', `HEAD:${path}`));
      if (findings.length === 0) return `${path}: nothing flagged`;
      const lines = findings.map(({ rule, line, statement }) => `  line ${line}, ${rule}: ${statement}`);
      return [`${path}: FLAGGED`, ...lines].join('\n');
    })
    .join('\n');
}

if (argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(report(argv[2]));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    exit(1);
  }
}
