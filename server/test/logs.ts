import assert from 'node:assert/strict';
import type { Logger } from '../src/logger.ts';

type Level = 'warn' | 'error';

type CapturedLog = { level: Level; msg: string; fields: Record<string, unknown> };

let captured: CapturedLog[] = [];
let infos: { msg: string; fields: Record<string, unknown> }[] = [];

function capture(level: Level) {
  return (msg: string, fields: Record<string, unknown> = {}) => {
    captured.push({ level, msg, fields });
  };
}

export const testLogger: Logger = {
  info: (msg, fields = {}) => {
    infos.push({ msg, fields });
  },
  warn: capture('warn'),
  error: capture('error'),
};

export function expectLog(level: Level, msg: string): Record<string, unknown> {
  const index = captured.findIndex((entry) => entry.level === level && entry.msg === msg);
  assert.notEqual(index, -1, `Expected a ${level} log line "${msg}", got ${JSON.stringify(captured)}`);
  return captured.splice(index, 1)[0].fields;
}

export function infoLogs(msg: string): Record<string, unknown>[] {
  return infos.filter((entry) => entry.msg === msg).map((entry) => entry.fields);
}

export function takeUnexpectedLogs(): CapturedLog[] {
  infos = [];
  const unexpected = captured;
  captured = [];
  return unexpected;
}
