import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { readTokenSheet } from '../src/styles/token-sheet.ts';

export type Violation = { file: string; line: number; rule: string; text: string };

const CLIENT = join(import.meta.dirname, '..');
const TOKENS = join(CLIENT, 'src/styles/tokens.css');
const SOURCES = /\.(ts|tsx|css|html)$/;

const RULES: { rule: string; pattern: RegExp }[] = [
  { rule: 'literal colour', pattern: /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi },
  { rule: 'literal colour', pattern: /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/gi },
  { rule: 'literal size', pattern: /(?<![\w-])\d*\.?\d+(?:px|rem|em|vh|vw|dvh|svh|lvh|ch|ms)(?![\w-])/gi },
  { rule: 'arbitrary Tailwind value', pattern: /[a-z0-9]-\[[^\]\s]+\]/gi },
  { rule: 'arbitrary Tailwind property', pattern: /\[[a-z-]+:[^\]\s]+\]/g },
];

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function primitiveNames(tokensCss: string): string[] {
  return [...readTokenSheet(tokensCss).primitives.keys()];
}

export function lintSource(file: string, source: string, primitives: string[]): Violation[] {
  const rules = [
    ...RULES,
    ...primitives.map((name) => ({
      rule: 'primitive token',
      pattern: new RegExp(`(?<!\\w)(?:--)?${escape(name.slice(2))}(?![\\w-])`, 'g'),
    })),
  ];
  return source.split('\n').flatMap((text, index) =>
    rules.flatMap(({ rule, pattern }) =>
      [...text.matchAll(pattern)].map((match) => ({ file, line: index + 1, rule, text: match[0] })),
    ),
  );
}

function sourceFiles(): string[] {
  const src = readdirSync(join(CLIENT, 'src'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && SOURCES.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
  return [join(CLIENT, 'index.html'), ...src].filter((file) => file !== TOKENS);
}

if (import.meta.main) {
  const primitives = primitiveNames(readFileSync(TOKENS, 'utf8'));
  const violations = sourceFiles().flatMap((file) =>
    lintSource(relative(CLIENT, file), readFileSync(file, 'utf8'), primitives),
  );
  for (const { file, line, rule, text } of violations) console.error(`${file}:${line}: ${rule} ${text}`);
  console.log(`${violations.length} token violation(s) outside src/styles/tokens.css`);
  if (violations.length > 0) process.exitCode = 1;
}
