import { resolve } from 'node:path';

const DEFAULT_UPLOADS_DIR = 'data/uploads';
const DEFAULT_NOMINATIM_URL = 'https://nominatim.openstreetmap.org';
const NOMINATIM_INTERVAL_MS = 1000;
const NOMINATIM_TIMEOUT_MS = 5000;
const NODE_ENVS = ['development', 'test', 'production'] as const;

export type NodeEnv = (typeof NODE_ENVS)[number];

export type Config = {
  nodeEnv: NodeEnv;
  port: number;
  publicUrl: string;
  databaseUrl: string;
  databaseUrlTest: string | null;
  rateLimits: { global: number; registration: number; login: number; loginIp: number; resend: number; resendIp: number; passwordReset: number; passwordResetIp: number; sensitiveAccount: number; emailChange: number; profileWrites: number; reads: number; upload: number; geocoding: number };
  smtp: { host: string; port: number; secure: boolean; user: string | null; pass: string | null };
  mailFrom: string;
  uploadsDir: string;
  nominatim: { url: string; email: string | null; intervalMs: number; timeoutMs: number };
};

export type ConfigResult =
  | { ok: true; config: Config }
  | { ok: false; errors: string[] };

type Env = Record<string, string | undefined>;

export function parseConfig(env: Env): ConfigResult {
  const errors: string[] = [];

  function required(name: string): string | null {
    const value = env[name]?.trim();
    if (!value) {
      errors.push(`${name} is missing`);
      return null;
    }
    return value;
  }

  function nodeEnv(): NodeEnv | null {
    const value = required('NODE_ENV');
    if (value === null) return null;
    const match = NODE_ENVS.find((candidate) => candidate === value);
    if (!match) errors.push(`NODE_ENV must be one of ${NODE_ENVS.join(', ')}`);
    return match ?? null;
  }

  function port(name: string): number | null {
    const value = required(name);
    if (value === null) return null;
    const number = Number(value);
    if (!/^\d+$/.test(value) || number < 1 || number > 65535) {
      errors.push(`${name} must be a port number between 1 and 65535`);
      return null;
    }
    return number;
  }

  function url(name: string, protocols: string[]): string | null {
    const value = required(name);
    if (value === null) return null;
    if (!URL.canParse(value) || !protocols.includes(new URL(value).protocol)) {
      errors.push(`${name} must be a URL starting with ${protocols.map((p) => `${p}//`).join(' or ')}`);
      return null;
    }
    return value;
  }

  function origin(name: string): string | null {
    const value = url(name, ['http:', 'https:']);
    if (value === null) return null;
    const parsed = new URL(value);
    if (parsed.origin !== value.replace(/\/$/, '')) {
      errors.push(`${name} must be an origin, with no path, query or fragment`);
      return null;
    }
    return parsed.origin;
  }

  function positiveInteger(name: string, fallback: number): number | null {
    const value = env[name]?.trim();
    if (!value) return fallback;
    if (!/^\d+$/.test(value) || Number(value) < 1) {
      errors.push(`${name} must be a positive whole number`);
      return null;
    }
    return Number(value);
  }

  function boolean(name: string, fallback: boolean): boolean | null {
    const value = env[name]?.trim();
    if (!value) return fallback;
    if (value !== 'true' && value !== 'false') {
      errors.push(`${name} must be true or false`);
      return null;
    }
    return value === 'true';
  }

  function optional(name: string): string | null {
    return env[name]?.trim() || null;
  }

  function optionalUrl(name: string, fallback: string): string | null {
    return env[name]?.trim() ? url(name, ['http:', 'https:']) : fallback;
  }

  const postgres = ['postgres:', 'postgresql:'];
  const parsedNodeEnv = nodeEnv();
  const parsedPort = port('PORT');
  const publicUrl = origin('PUBLIC_URL');
  const databaseUrl = url('DATABASE_URL', postgres);
  const databaseUrlTest = parsedNodeEnv === 'test' ? url('DATABASE_URL_TEST', postgres) : null;
  const rateLimitGlobal = positiveInteger('RATE_LIMIT_GLOBAL', 600);
  const rateLimitRegistration = positiveInteger('RATE_LIMIT_REGISTRATION', 5);
  const rateLimitLogin = positiveInteger('RATE_LIMIT_LOGIN', 10);
  const rateLimitLoginIp = positiveInteger('RATE_LIMIT_LOGIN_IP', 100);
  const rateLimitResend = positiveInteger('RATE_LIMIT_RESEND', 3);
  const rateLimitResendIp = positiveInteger('RATE_LIMIT_RESEND_IP', 10);
  const rateLimitPasswordReset = positiveInteger('RATE_LIMIT_PASSWORD_RESET', 3);
  const rateLimitPasswordResetIp = positiveInteger('RATE_LIMIT_PASSWORD_RESET_IP', 10);
  const rateLimitSensitiveAccount = positiveInteger('RATE_LIMIT_SENSITIVE_ACCOUNT', 5);
  const rateLimitEmailChange = positiveInteger('RATE_LIMIT_EMAIL_CHANGE', 3);
  const rateLimitProfileWrites = positiveInteger('RATE_LIMIT_PROFILE_WRITES', 60);
  const rateLimitReads = positiveInteger('RATE_LIMIT_READS', 120);
  const rateLimitUpload = positiveInteger('RATE_LIMIT_UPLOAD', 20);
  const rateLimitGeocoding = positiveInteger('RATE_LIMIT_GEOCODING', 10);
  const nominatimUrl = optionalUrl('NOMINATIM_URL', DEFAULT_NOMINATIM_URL);
  const smtpHost = required('SMTP_HOST');
  const smtpPort = port('SMTP_PORT');
  const smtpSecure = boolean('SMTP_SECURE', false);
  const mailFrom = required('MAIL_FROM');

  if (
    parsedNodeEnv === null ||
    parsedPort === null ||
    publicUrl === null ||
    databaseUrl === null ||
    rateLimitGlobal === null ||
    rateLimitRegistration === null ||
    rateLimitLogin === null ||
    rateLimitLoginIp === null ||
    rateLimitResend === null ||
    rateLimitResendIp === null ||
    rateLimitPasswordReset === null ||
    rateLimitPasswordResetIp === null ||
    rateLimitSensitiveAccount === null ||
    rateLimitEmailChange === null ||
    rateLimitProfileWrites === null ||
    rateLimitReads === null ||
    rateLimitUpload === null ||
    rateLimitGeocoding === null ||
    nominatimUrl === null ||
    smtpHost === null ||
    smtpPort === null ||
    smtpSecure === null ||
    mailFrom === null ||
    errors.length > 0
  ) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    config: {
      nodeEnv: parsedNodeEnv,
      port: parsedPort,
      publicUrl,
      databaseUrl,
      databaseUrlTest,
      rateLimits: {
        global: rateLimitGlobal,
        registration: rateLimitRegistration,
        login: rateLimitLogin,
        loginIp: rateLimitLoginIp,
        resend: rateLimitResend,
        resendIp: rateLimitResendIp,
        passwordReset: rateLimitPasswordReset,
        passwordResetIp: rateLimitPasswordResetIp,
        sensitiveAccount: rateLimitSensitiveAccount,
        emailChange: rateLimitEmailChange,
        profileWrites: rateLimitProfileWrites,
        reads: rateLimitReads,
        upload: rateLimitUpload,
        geocoding: rateLimitGeocoding,
      },
      smtp: { host: smtpHost, port: smtpPort, secure: smtpSecure, user: optional('SMTP_USER'), pass: optional('SMTP_PASS') },
      mailFrom,
      uploadsDir: resolve(optional('UPLOADS_DIR') ?? DEFAULT_UPLOADS_DIR),
      nominatim: { url: nominatimUrl, email: optional('NOMINATIM_EMAIL'), intervalMs: NOMINATIM_INTERVAL_MS, timeoutMs: NOMINATIM_TIMEOUT_MS },
    },
  };
}

export function loadConfig(): Config {
  const result = parseConfig(process.env);
  if (!result.ok) {
    process.stderr.write(`Invalid configuration:\n${result.errors.map((error) => `- ${error}\n`).join('')}`);
    process.exit(1);
  }
  return result.config;
}
