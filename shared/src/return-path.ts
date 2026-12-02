const FALLBACK = '/';
const RELATIVE_PATH = /^\/(?![/\\])[^\p{Cc}]*$/u;

export function safeReturnPath(value: string | null | undefined): string {
  return typeof value === 'string' && value.startsWith('/') && RELATIVE_PATH.test(value) ? value : FALLBACK;
}
