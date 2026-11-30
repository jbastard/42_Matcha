import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SERVER_LOG = join(import.meta.dirname, 'server.log');

function isProblem(line: string): boolean {
  try {
    const { level } = JSON.parse(line) as { level?: unknown };
    return level === 'warn' || level === 'error';
  } catch {
    return true;
  }
}

export function readServerLogProblems(): string[] {
  return readFileSync(SERVER_LOG, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '' && isProblem(line));
}
