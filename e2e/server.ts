import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { openSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const PORT = 3300;
const STOP_TIMEOUT_MS = 5000;
const START_TIMEOUT_MS = 60_000;

export const BASE_URL = `http://localhost:${PORT}`;
export const SERVER_LOG = join(import.meta.dirname, 'server.log');

process.loadEnvFile(join(ROOT, '.env'));
const databaseUrlTest = process.env.DATABASE_URL_TEST;
if (!databaseUrlTest) {
  throw new Error('DATABASE_URL_TEST is missing from .env: run npm run env:init');
}

const serverEnv = {
  ...process.env,
  NODE_ENV: 'production',
  PORT: String(PORT),
  PUBLIC_URL: BASE_URL,
  DATABASE_URL: databaseUrlTest,
};

function run(script: string, log: number): ChildProcess {
  return spawn(process.execPath, [script], { cwd: ROOT, env: serverEnv, stdio: ['ignore', log, log] });
}

async function isUp(): Promise<boolean> {
  try {
    return (await fetch(`${BASE_URL}/health`)).ok;
  } catch {
    return false;
  }
}

async function waitUntilUp(server: ChildProcess): Promise<void> {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`The server exited with code ${server.exitCode}, see ${SERVER_LOG}`);
    if (await isUp()) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`The server did not answer ${BASE_URL}/health within ${START_TIMEOUT_MS} ms, see ${SERVER_LOG}`);
}

async function stop(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null || server.signalCode !== null) return;
  const exited = once(server, 'exit');
  server.kill('SIGTERM');
  const timer = setTimeout(() => server.kill('SIGKILL'), STOP_TIMEOUT_MS);
  await exited;
  clearTimeout(timer);
}

function isProblem(line: string): boolean {
  try {
    const { level } = JSON.parse(line) as { level?: unknown };
    return level === 'warn' || level === 'error';
  } catch {
    return true;
  }
}

function checkServerLog(): void {
  const problems = readFileSync(SERVER_LOG, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '' && isProblem(line));
  if (problems.length > 0) {
    throw new Error(`The server logged ${problems.length} warning or error line(s) in ${SERVER_LOG}:\n${problems.join('\n')}`);
  }
}

export async function startServer(): Promise<() => Promise<void>> {
  if (await isUp()) throw new Error(`${BASE_URL} is already in use: stop whatever listens on port ${PORT}`);
  const log = openSync(SERVER_LOG, 'w');
  const [code] = await once(run('server/scripts/migrate.ts', log), 'exit');
  if (code !== 0) throw new Error(`Migrations failed with code ${code}, see ${SERVER_LOG}`);
  const server = run('server/src/main.ts', log);
  try {
    await waitUntilUp(server);
  } catch (error) {
    await stop(server);
    throw error;
  }
  return async () => {
    await stop(server);
    checkServerLog();
  };
}
