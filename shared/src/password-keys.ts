import { normalise } from './validation.ts';

const LEADING_OR_TRAILING_NON_LETTERS = /^[^\p{L}]+|[^\p{L}]+$/gu;

const FOLDED_CHARACTERS: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '!': 'i',
  '|': 'i',
  l: 'i',
  '3': 'e',
  '4': 'a',
  '@': 'a',
  '5': 's',
  $: 's',
  '7': 't',
  '+': 't',
  '8': 'b',
  '9': 'g',
};

export function commonPasswordKeys(password: string): string[] {
  const lowercase = normalise(password).toLowerCase();
  const stripped = lowercase.replace(LEADING_OR_TRAILING_NON_LETTERS, '');
  const folded = [...stripped].map((character) => FOLDED_CHARACTERS[character] ?? character).join('');
  return [...new Set([folded, lowercase])].filter((key) => key !== '');
}
