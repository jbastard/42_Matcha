import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { type Context, lintSource, loadUnbackedCheck, primitiveNames } from './lint-tokens.ts';

const PRIMITIVES = primitiveNames(':root { --green-700: #3d5c2a; --radius-lg: 1rem; } @theme static { --color-primary: var(--green-700); }');

const THEME = `@import 'tailwindcss';
@theme { --*: initial; --breakpoint-md: 48rem; --spacing-xs: 0.75rem; --radius-card: 1rem; --color-primary: #3d5c2a; }`;

let context: Context;

before(async () => {
  context = { primitives: PRIMITIVES, isUnbacked: await loadUnbackedCheck(THEME, import.meta.dirname) };
});

function rulesOf(source: string, file = 'example.tsx'): string[] {
  return lintSource(file, source, context).map((violation) => violation.rule);
}

test('primitive names come from the :root block only', () => {
  assert.deepEqual(PRIMITIVES, ['--green-700', '--radius-lg']);
});

test('semantic utilities, variants and semantic variables pass', () => {
  assert.deepEqual(
    rulesOf('<p className="flex bg-primary p-xs md:p-xs hover:bg-primary rounded-card" style={{ color: "var(--color-text)" }} />'),
    [],
  );
});

test('literal colours fail', () => {
  assert.deepEqual(rulesOf('color: #3d5c2a; background: rgb(0 0 0); border-color: #fff;', 'example.css'), [
    'literal colour',
    'literal colour',
    'literal colour',
  ]);
});

test('colour functions fail inside strings of scripts, not as calls', () => {
  assert.deepEqual(rulesOf("const a = { color: 'rgb(0 0 0)' }; color('--color-text');"), ['literal colour']);
});

test('anchors that look like hex colours pass', () => {
  assert.deepEqual(rulesOf('<a href="#add">Add</a> <Link to="#face">Face</Link>'), []);
});

test('literal sizes fail', () => {
  assert.deepEqual(rulesOf('padding: 12px; margin: 1.5rem; transition-duration: 150ms;', 'example.css'), [
    'literal size',
    'literal size',
    'literal size',
  ]);
});

test('unitless sizes in style objects fail, zero passes', () => {
  assert.deepEqual(rulesOf('<span style={{ width: 44, marginTop: 0.5, top: 0 }} />'), ['literal size', 'literal size']);
});

test('arbitrary Tailwind values, properties and variants fail', () => {
  assert.deepEqual(rulesOf('<p className="w-[13px] [mask-type:alpha] [&>svg]:flex" />'), [
    'literal size',
    'arbitrary Tailwind value',
    'arbitrary Tailwind property',
    'arbitrary Tailwind variant',
  ]);
});

test('primitive tokens fail as variables and as utility suffixes', () => {
  assert.deepEqual(rulesOf('<p className="text-green-700" style={{ borderRadius: "var(--radius-lg)" }} />'), [
    'primitive token',
    'primitive token',
    'utility with no token',
  ]);
});

test('utilities with no token behind them fail, with their variants', () => {
  assert.deepEqual(
    lintSource('example.tsx', '<p className="p-4 rounded-lg shadow-md sm:flex" />', context).map(({ rule, text }) => `${rule} ${text}`),
    ['utility with no token p-4', 'utility with no token rounded-lg', 'utility with no token shadow-md', 'utility with no token sm:flex'],
  );
});

test('in CSS, only @apply is read for utilities, not property names', () => {
  assert.deepEqual(rulesOf('a {\n  border-color: var(--color-primary);\n  @apply p-4 p-xs;\n}', 'example.css'), [
    'utility with no token',
  ]);
});

test('arbitrary values and unbacked utilities fail in variant maps', () => {
  assert.deepEqual(rulesOf("const VARIANTS = {\n  primary: 'bg-[#fff]',\n  sm: 'p-[13px]',\n  md: 'p-4',\n};"), [
    'literal colour',
    'arbitrary Tailwind value',
    'literal size',
    'arbitrary Tailwind value',
    'utility with no token',
  ]);
});

test('prose and code words are not utilities', () => {
  assert.deepEqual(rulesOf("import { from } from 'x'; // text to contrast with shadow"), []);
});

test('a violation reports its line', () => {
  assert.equal(lintSource('example.css', 'a {}\nb { color: #000; }', context)[0].line, 2);
  assert.equal(lintSource('example.tsx', 'const a = 1;\n<p className="p-4" />', context)[0].line, 2);
});
