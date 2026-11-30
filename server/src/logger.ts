export type LogLevel = 'info' | 'warn' | 'error';

export type LogFields = Record<string, unknown>;

export type Logger = Record<LogLevel, (msg: string, fields?: LogFields) => void>;

type Sink = { write(line: string): unknown };

export function createLogger(sink: Sink = process.stdout, now: () => Date = () => new Date()): Logger {
  function log(level: LogLevel, msg: string, fields: LogFields = {}): void {
    sink.write(`${JSON.stringify({ level, time: now().toISOString(), msg, ...fields })}\n`);
  }
  return {
    info: (msg, fields) => log('info', msg, fields),
    warn: (msg, fields) => log('warn', msg, fields),
    error: (msg, fields) => log('error', msg, fields),
  };
}
