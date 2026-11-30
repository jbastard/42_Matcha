import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lintSource, primitiveNames } from './lint-tokens.ts';

const PRIMITIVES = primitiveNames(':root { --green-700: #3d5c2a; --radius-lg: 1rem; } @theme static { --color-primary: var(--green-700); }');

function rulesOf(source: string): string[] {
  return lintSource('example.tsx', source, PRIMITIVES).map((violation) => violation.rule);
}

test('primitive names come from the :root block only', () => {
  assert.deepEqual(PRIMITIVES, ['--green-700', '--radius-lg']);
});

test('semantic utilities and semantic variables pass', () => {
  assert.deepEqual(rulesOf('<p className="bg-primary p-xs rounded-card" style={{ color: "var(--color-text)" }} />'), []);
});

test('literal colours fail', () => {
  assert.deepEqual(rulesOf('color: #3d5c2a; background: rgb(0 0 0); border-color: #fff;'), [
    'literal colour',
    'literal colour',
    'literal colour',
  ]);
});

test('literal sizes fail', () => {
  assert.deepEqual(rulesOf('padding: 12px; margin: 1.5rem; transition-duration: 150ms;'), [
    'literal size',
    'literal size',
    'literal size',
  ]);
});

test('arbitrary Tailwind values and properties fail', () => {
  assert.deepEqual(rulesOf('<p className="w-[13px] [mask-type:alpha]" />'), [
    'literal size',
    'arbitrary Tailwind value',
    'arbitrary Tailwind property',
  ]);
});

test('primitive tokens fail as variables and as utility suffixes', () => {
  assert.deepEqual(rulesOf('<p className="text-green-700" style={{ borderRadius: "var(--radius-lg)" }} />'), [
    'primitive token',
    'primitive token',
  ]);
});

test('a violation reports its line', () => {
  assert.equal(lintSource('example.css', 'a {}\nb { color: #000; }', PRIMITIVES)[0].line, 2);
});
