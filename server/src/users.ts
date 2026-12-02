import type { Queries } from './db.ts';

export type NewUser = {
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  passwordHash: string;
  createdAt: Date;
};

export type TakenFields = { username: boolean; email: boolean };

export async function deleteStaleUnverified(
  tx: Queries,
  { username, email, createdBefore }: { username: string; email: string; createdBefore: Date },
): Promise<void> {
  await tx.query(
    'DELETE FROM users WHERE verified_at IS NULL AND created_at < $3 AND (username = $1 OR lower(email) = lower($2))',
    [username, email, createdBefore],
  );
}

export async function findTakenFields(tx: Queries, { username, email }: { username: string; email: string }): Promise<TakenFields> {
  const row = await tx.one<{ username: boolean; email: boolean }>(
    `SELECT
       EXISTS (SELECT 1 FROM users WHERE username = $1) AS username,
       EXISTS (SELECT 1 FROM users WHERE lower(email) = lower($2)) AS email`,
    [username, email],
  );
  return { username: row?.username ?? false, email: row?.email ?? false };
}

export async function insertUser(tx: Queries, user: NewUser): Promise<string> {
  const row = await tx.one<{ id: string }>(
    `INSERT INTO users (username, email, first_name, last_name, password_hash, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [user.username, user.email, user.firstName, user.lastName, user.passwordHash, user.createdAt],
  );
  if (!row) throw new Error('Insert returned no row');
  return row.id;
}

export async function markVerified(tx: Queries, userId: string, at: Date): Promise<void> {
  await tx.query('UPDATE users SET verified_at = $2 WHERE id = $1 AND verified_at IS NULL', [userId, at]);
}
