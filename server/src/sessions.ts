import type { Queries } from './db.ts';
import { hashToken } from './tokens.ts';

const DAY_MS = 86_400_000;

export const SESSION_IDLE_MS = 7 * DAY_MS;
export const SESSION_ABSOLUTE_MS = 30 * DAY_MS;

export type SessionUser = { id: string; username: string; profileComplete: boolean; profilePictureId: string | null };

export async function insertSession(
  tx: Queries,
  { token, userId, createdAt }: { token: string; userId: string; createdAt: Date },
): Promise<void> {
  await tx.query('INSERT INTO sessions (token_hash, user_id, created_at, last_used_at, expires_at) VALUES ($1, $2, $3, $3, $4)', [
    hashToken(token),
    userId,
    createdAt,
    new Date(createdAt.getTime() + SESSION_ABSOLUTE_MS),
  ]);
}

export async function useSession(tx: Queries, { token, now }: { token: string; now: Date }): Promise<SessionUser | null> {
  const idleSince = new Date(now.getTime() - SESSION_IDLE_MS);
  const row = await tx.one<{ id: string; username: string; is_complete: boolean; profile_picture_id: string | null }>(
    `UPDATE sessions SET last_used_at = $2
     FROM users JOIN profiles ON profiles.user_id = users.id
     WHERE sessions.token_hash = $1 AND users.id = sessions.user_id AND sessions.expires_at > $2 AND sessions.last_used_at > $3
     RETURNING users.id, users.username, profiles.is_complete,
       (SELECT photos.id FROM photos WHERE photos.user_id = users.id AND photos.is_profile_picture) AS profile_picture_id`,
    [hashToken(token), now, idleSince],
  );
  if (row === null) {
    await tx.query('DELETE FROM sessions WHERE token_hash = $1 AND (expires_at <= $2 OR last_used_at <= $3)', [
      hashToken(token),
      now,
      idleSince,
    ]);
  }
  return row && { id: row.id, username: row.username, profileComplete: row.is_complete, profilePictureId: row.profile_picture_id };
}

export async function deleteSession(tx: Queries, token: string): Promise<void> {
  await tx.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}

export async function deleteSessionsOf(tx: Queries, userId: string, exceptToken: string | null = null): Promise<void> {
  await tx.query('DELETE FROM sessions WHERE user_id = $1 AND ($2::bytea IS NULL OR token_hash <> $2)', [
    userId,
    exceptToken === null ? null : hashToken(exceptToken),
  ]);
}
