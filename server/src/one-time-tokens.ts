import type { Queries } from './db.ts';
import { hashToken } from './tokens.ts';

export type TokenPurpose = 'email_verification' | 'password_reset' | 'email_change';

export async function issueToken(
  tx: Queries,
  { userId, purpose, token, expiresAt }: { userId: string; purpose: TokenPurpose; token: string; expiresAt: Date },
): Promise<void> {
  await tx.query('DELETE FROM one_time_tokens WHERE user_id = $1 AND purpose = $2', [userId, purpose]);
  await tx.query('INSERT INTO one_time_tokens (token_hash, user_id, purpose, expires_at) VALUES ($1, $2, $3, $4)', [
    hashToken(token),
    userId,
    purpose,
    expiresAt,
  ]);
}

export async function consumeToken(
  tx: Queries,
  { token, purpose, now }: { token: string; purpose: TokenPurpose; now: Date },
): Promise<string | null> {
  const row = await tx.one<{ user_id: string }>(
    'DELETE FROM one_time_tokens WHERE token_hash = $1 AND purpose = $2 AND expires_at > $3 RETURNING user_id',
    [hashToken(token), purpose, now],
  );
  return row?.user_id ?? null;
}

export async function deleteTokensOf(tx: Queries, userId: string, purposes: TokenPurpose[]): Promise<void> {
  await tx.query('DELETE FROM one_time_tokens WHERE user_id = $1 AND purpose = ANY($2)', [userId, purposes]);
}
