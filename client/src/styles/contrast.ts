import { resolve, type Theme, type TokenSheet } from './token-sheet.ts';

export const BODY_TEXT = 4.5;
export const LARGE_TEXT_AND_UI = 3;

export type Pair = { foreground: string; background: string; minimum: number };

export type PairResult = Pair & { theme: Theme; ratio: number; passes: boolean };

const SURFACES = ['--color-background', '--color-surface', '--color-surface-raised'];
const ALL_SURFACES = [...SURFACES, '--color-surface-muted'];
const FEEDBACK = ['danger', 'warning', 'success', 'info'];

function each(foregrounds: string[], backgrounds: string[], minimum: number): Pair[] {
  return foregrounds.flatMap((foreground) => backgrounds.map((background) => ({ foreground, background, minimum })));
}

export const PAIRS: Pair[] = [
  ...each(['--color-text', '--color-text-muted'], ALL_SURFACES, BODY_TEXT),
  ...each(['--color-primary'], [...ALL_SURFACES, '--color-primary-subtle'], BODY_TEXT),
  ...each(['--color-background'], ['--color-text'], BODY_TEXT),
  ...each(['--color-on-primary'], ['--color-primary', '--color-primary-hover'], BODY_TEXT),
  ...each(['--color-on-primary-subtle'], ['--color-primary-subtle'], BODY_TEXT),
  ...each(['--color-on-accent'], ['--color-accent', '--color-accent-hover'], BODY_TEXT),
  ...each(['--color-on-accent-subtle'], ['--color-accent-subtle'], BODY_TEXT),
  ...FEEDBACK.flatMap((role) => [
    ...each([`--color-${role}`], SURFACES, BODY_TEXT),
    ...each([`--color-on-${role}`], [`--color-${role}`], BODY_TEXT),
    ...each([`--color-on-${role}-subtle`], [`--color-${role}-subtle`], BODY_TEXT),
  ]),
  ...each(['--color-on-danger'], ['--color-danger-hover'], BODY_TEXT),
  ...each(['--color-border-strong', '--color-focus'], ALL_SURFACES, LARGE_TEXT_AND_UI),
  ...each(['--color-accent', '--color-online'], ALL_SURFACES, LARGE_TEXT_AND_UI),
];

function channels(hex: string): [number, number, number] {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`${hex} is not an opaque #rrggbb colour`);
  const value = Number.parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function luminance(hex: string): number {
  const [red, green, blue] = channels(hex).map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

export function checkPairs(sheet: TokenSheet, pairs: Pair[] = PAIRS): PairResult[] {
  return (['light', 'dark'] as const).flatMap((theme) =>
    pairs.map((pair) => {
      const foreground = resolve(sheet, pair.foreground, theme);
      const background = resolve(sheet, pair.background, theme);
      if (foreground === undefined) throw new Error(`${pair.foreground} has no ${theme} value`);
      if (background === undefined) throw new Error(`${pair.background} has no ${theme} value`);
      const ratio = contrastRatio(foreground, background);
      return { ...pair, theme, ratio, passes: ratio >= pair.minimum };
    }),
  );
}
