import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPairs, contrastRatio } from '../src/styles/contrast.ts';
import { readTokenSheet } from '../src/styles/token-sheet.ts';

const SHEET = readTokenSheet(`
  :root { --ink: #222222; --paper: #ffffff; --mist: #cccccc; }
  @theme static { --color-text: var(--ink); --color-surface: var(--paper); }
  @media (prefers-color-scheme: dark) { :root { --color-text: var(--mist); --color-surface: var(--paper); } }
`);

test('black on white is 21:1 and the ratio is symmetric', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(contrastRatio('#ffffff', '#000000'), 21);
});

test('a pair is checked in both themes through the dark overrides', () => {
  const results = checkPairs(SHEET, [{ foreground: '--color-text', background: '--color-surface', minimum: 4.5 }]);
  assert.deepEqual(
    results.map(({ theme, passes }) => ({ theme, passes })),
    [
      { theme: 'light', passes: true },
      { theme: 'dark', passes: false },
    ],
  );
});

test('a token missing from the sheet is an error, not a pass', () => {
  assert.throws(() => checkPairs(SHEET, [{ foreground: '--color-missing', background: '--color-surface', minimum: 3 }]));
});
