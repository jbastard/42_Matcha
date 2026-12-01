export const PRIMITIVES = ':root';
export const SEMANTIC = '@theme static';
export const DARK = '@media (prefers-color-scheme: dark)';
export const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)';

export type Declaration = { name: string; value: string; context: string[] };

export type TokenSheet = {
  primitives: Map<string, string>;
  semantic: Map<string, string>;
  dark: Map<string, string>;
  reducedMotion: Map<string, string>;
};

export type Theme = 'light' | 'dark';

export function readDeclarations(css: string): Declaration[] {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const declarations: Declaration[] = [];
  const context: string[] = [];
  let buffer = '';
  for (const character of source) {
    if (character === '{') {
      context.push(buffer.trim().replace(/\s+/g, ' '));
      buffer = '';
    } else if (character === '}') {
      addDeclaration(buffer, context, declarations);
      context.pop();
      buffer = '';
    } else if (character === ';') {
      addDeclaration(buffer, context, declarations);
      buffer = '';
    } else {
      buffer += character;
    }
  }
  return declarations;
}

function addDeclaration(text: string, context: string[], declarations: Declaration[]): void {
  const match = /^\s*(--[\w-]+)\s*:\s*([\s\S]+?)\s*$/.exec(text);
  if (match) declarations.push({ name: match[1], value: match[2].replace(/\s+/g, ' '), context: [...context] });
}

export function readTokenSheet(css: string): TokenSheet {
  const sheet: TokenSheet = { primitives: new Map(), semantic: new Map(), dark: new Map(), reducedMotion: new Map() };
  for (const { name, value, context } of readDeclarations(css)) {
    const path = context.join(' > ');
    if (path === PRIMITIVES) sheet.primitives.set(name, value);
    else if (path === SEMANTIC) sheet.semantic.set(name, value);
    else if (context[0] === DARK) sheet.dark.set(name, value);
    else if (context[0] === REDUCED_MOTION) sheet.reducedMotion.set(name, value);
  }
  return sheet;
}

export function semanticValue(sheet: TokenSheet, name: string, theme: Theme): string | undefined {
  return (theme === 'dark' ? sheet.dark.get(name) : undefined) ?? sheet.semantic.get(name);
}

export function referencedPrimitive(value: string): string | undefined {
  return /^var\((--[\w-]+)\)$/.exec(value)?.[1];
}

export function resolve(sheet: TokenSheet, name: string, theme: Theme): string | undefined {
  const value = semanticValue(sheet, name, theme);
  if (value === undefined) return undefined;
  const primitive = referencedPrimitive(value);
  return primitive === undefined ? value : sheet.primitives.get(primitive);
}
