import type { Result } from './common.ts';
import type { SessionUser } from './session.ts';

export type RegisterBody = { email: string; username: string; firstName: string; lastName: string; password: string };
export type RegisterResponse = Result;

export type VerifyBody = { token: string };
export type VerifyResponse = Result;

export type VerifyResendBody = { username: string; password: string };
export type VerifyResendResponse = Result;

export type LoginBody = { username: string; password: string };
export type LoginResponse = Result<SessionUser>;

export type PasswordResetRequestBody = { email: string };
export type PasswordResetRequestResponse = Result;

export type PasswordResetBody = { token: string; password: string };
export type PasswordResetResponse = Result;

export type EmailChangeConfirmBody = { token: string };
export type EmailChangeConfirmResponse = Result;

export type LogoutResponse = Record<string, never>;
