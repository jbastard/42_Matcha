import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { __unstable__loadDesignSystem as loadDesignSystem } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import { readTokenSheet } from '../src/styles/token-sheet.ts';

export type Violation = { file: string; line: number; rule: string; text: string };

export type Context = { primitives: string[]; isUnbacked: (candidate: string) => boolean };

type Rule = { rule: string; pattern: RegExp; onlyIn?: RegExp; inString?: boolean };

const CLIENT = join(import.meta.dirname, '..');
const STYLES = join(CLIENT, 'src/styles');
const TOKENS = join(STYLES, 'tokens.css');
const APP_CSS = join(STYLES, 'app.css');
const SOURCES = /\.(ts|tsx|css|html)$/;
const SCRIPTS = /\.(ts|tsx)$/;

const SIZE_PROPERTIES =
  'width|height|minWidth|maxWidth|minHeight|maxHeight|padding\\w*|margin\\w*|gap|rowGap|columnGap|top|right|bottom|left|inset\\w*|fontSize|lineHeight|letterSpacing|borderRadius|borderWidth|outlineWidth|outlineOffset|flexBasis';

const COLOUR_FUNCTION = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/gi;

const RULES: Rule[] = [
  {
    rule: 'literal colour',
    pattern: /(?<!(?:href|to)=["'{`]*)#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi,
  },
  { rule: 'literal colour', pattern: COLOUR_FUNCTION, onlyIn: /\.(css|html)$/ },
  { rule: 'literal colour', pattern: COLOUR_FUNCTION, onlyIn: SCRIPTS, inString: true },
  { rule: 'literal size', pattern: /(?<![\w-])\d*\.?\d+(?:px|rem|em|vh|vw|dvh|svh|lvh|ch|ms)(?![\w-])/gi },
  {
    rule: 'literal size',
    pattern: new RegExp(`(?<![\\w-])(?:${SIZE_PROPERTIES})\\s*:\\s*-?(?!0(?![\\d.]))\\d*\\.?\\d+(?![\\w.%-])`, 'g'),
    onlyIn: SCRIPTS,
  },
  { rule: 'arbitrary Tailwind value', pattern: /[a-z0-9]-\[[^\]\s]+\]/gi },
  { rule: 'arbitrary Tailwind property', pattern: /\[[a-z-]+:[^\]\s]+\]/g },
  { rule: 'arbitrary Tailwind variant', pattern: /\[[&@][^\]\s]*\]:/g },
];

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function primitiveNames(tokensCss: string): string[] {
  return [...readTokenSheet(tokensCss).primitives.keys()];
}

function utilityOf(candidate: string): string {
  let depth = 0;
  let start = 0;
  for (let index = 0; index < candidate.length; index++) {
    const character = candidate[index];
    if (character === '[' || character === '(') depth++;
    else if (character === ']' || character === ')') depth--;
    else if (character === ':' && depth === 0) start = index + 1;
  }
  return candidate.slice(start).replace(/^!|!$/g, '');
}

export async function loadUnbackedCheck(css: string, base: string): Promise<(candidate: string) => boolean> {
  const designSystem = await loadDesignSystem(css, { base });
  return (candidate) => {
    const utility = utilityOf(candidate);
    return (
      !candidate.startsWith('--') &&
      (utility !== candidate || utility.includes('-')) &&
      designSystem.parseCandidate(utility).length > 0 &&
      designSystem.candidatesToCss([candidate])[0] === null
    );
  };
}

function isInString(line: string, index: number): boolean {
  return (line.slice(0, index).match(/["'`]/g) ?? []).length % 2 === 1;
}

function lineAt(source: string, position: number): number {
  return source.slice(0, position).split('\n').length;
}

function utilityContent(file: string, source: string): string {
  if (!file.endsWith('.css')) return source;
  return source
    .split('\n')
    .map((line) => (/^\s*@apply\s/.test(line) ? line : ''))
    .join('\n');
}

function isLoneWordOutsideClasses(content: string, candidate: string, position: number): boolean {
  const lineStart = content.lastIndexOf('\n', position - 1) + 1;
  const lineEnd = content.indexOf('\n', position);
  const line = content.slice(lineStart, lineEnd === -1 ? undefined : lineEnd);
  const column = position - lineStart;
  const quote = line[column - 1];
  const lone = ['"', "'", '`'].includes(quote) && line[column + candidate.length] === quote;
  return lone && !/class|clsx/i.test(line);
}

function unbackedUtilities(file: string, source: string, isUnbacked: Context['isUnbacked']): Violation[] {
  const content = utilityContent(file, source);
  return new Scanner({})
    .getCandidatesWithPositions({ content, extension: extname(file).slice(1) })
    .filter(({ candidate, position }) => isUnbacked(candidate) && !isLoneWordOutsideClasses(content, candidate, position))
    .map(({ candidate, position }) => ({
      file,
      line: lineAt(content, position),
      rule: 'utility with no token',
      text: candidate,
    }));
}

export function lintSource(file: string, source: string, { primitives, isUnbacked }: Context): Violation[] {
  const rules: Rule[] = [
    ...RULES,
    ...primitives.map((name): Rule => ({
      rule: 'primitive token',
      pattern: new RegExp(`(?<!\\w)(?:--)?${escape(name.slice(2))}(?![\\w-])`, 'g'),
    })),
  ].filter(({ onlyIn }) => !onlyIn || onlyIn.test(file));
  const matches = source.split('\n').flatMap((text, index) =>
    rules.flatMap(({ rule, pattern, inString }) =>
      [...text.matchAll(pattern)]
        .filter((match) => !inString || isInString(text, match.index))
        .map((match) => ({ file, line: index + 1, rule, text: match[0] })),
    ),
  );
  return [...matches, ...unbackedUtilities(file, source, isUnbacked)];
}

function sourceFiles(): string[] {
  const src = readdirSync(join(CLIENT, 'src'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && SOURCES.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
  return [join(CLIENT, 'index.html'), ...src].filter((file) => file !== TOKENS);
}

if (import.meta.main) {
  const context: Context = {
    primitives: primitiveNames(readFileSync(TOKENS, 'utf8')),
    isUnbacked: await loadUnbackedCheck(readFileSync(APP_CSS, 'utf8'), STYLES),
  };
  const violations = sourceFiles().flatMap((file) =>
    lintSource(relative(CLIENT, file), readFileSync(file, 'utf8'), context),
  );
  for (const { file, line, rule, text } of violations) console.error(`${file}:${line}: ${rule} ${text}`);
  console.log(`${violations.length} token violation(s) outside src/styles/tokens.css`);
  if (violations.length > 0) process.exitCode = 1;
}
