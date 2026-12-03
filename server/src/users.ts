import type { Queries } from './db.ts';
import type { PasswordContext } from './password.ts';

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

export type Credentials = {
  id: string;
  username: string;
  passwordHash: string | null;
  verifiedAt: Date | null;
  profileComplete: boolean;
  profilePictureId: string | null;
};

export async function findCredentials(tx: Queries, username: string): Promise<Credentials | null> {
  const row = await tx.one<{
    id: string;
    username: string;
    password_hash: string | null;
    verified_at: Date | null;
    is_complete: boolean;
    profile_picture_id: string | null;
  }>(
    `SELECT id, username, password_hash, verified_at, is_complete,
            (SELECT photos.id FROM photos WHERE photos.user_id = users.id AND photos.is_profile_picture) AS profile_picture_id
     FROM users JOIN profiles ON profiles.user_id = users.id
     WHERE username = $1`,
    [username],
  );
  return (
    row && {
      id: row.id,
      username: row.username,
      passwordHash: row.password_hash,
      verifiedAt: row.verified_at,
      profileComplete: row.is_complete,
      profilePictureId: row.profile_picture_id,
    }
  );
}

export async function findEmail(tx: Queries, userId: string): Promise<{ email: string; firstName: string } | null> {
  const row = await tx.one<{ email: string; first_name: string }>('SELECT email, first_name FROM users WHERE id = $1', [userId]);
  return row && { email: row.email, firstName: row.first_name };
}

export async function findByEmail(tx: Queries, email: string): Promise<{ id: string; email: string; firstName: string } | null> {
  const row = await tx.one<{ id: string; email: string; first_name: string }>(
    'SELECT id, email, first_name FROM users WHERE lower(email) = lower($1)',
    [email],
  );
  return row && { id: row.id, email: row.email, firstName: row.first_name };
}

export async function findPasswordContext(tx: Queries, userId: string): Promise<PasswordContext | null> {
  const row = await tx.one<{ username: string; first_name: string; last_name: string; email: string }>(
    'SELECT username, first_name, last_name, email FROM users WHERE id = $1',
    [userId],
  );
  return row && { username: row.username, firstName: row.first_name, lastName: row.last_name, email: row.email };
}

export async function replacePassword(tx: Queries, userId: string, passwordHash: string): Promise<void> {
  await tx.query('UPDATE users SET password_hash = $2 WHERE id = $1', [userId, passwordHash]);
}

export type AccountRow = {
  id: string;
  username: string;
  email: string;
  pendingEmail: string | null;
  hasPassword: boolean;
  firstName: string;
  lastName: string;
};

export async function findAccount(tx: Queries, userId: string): Promise<AccountRow | null> {
  const row = await tx.one<{
    id: string;
    username: string;
    email: string;
    pending_email: string | null;
    has_password: boolean;
    first_name: string;
    last_name: string;
  }>(
    'SELECT id, username, email, pending_email, password_hash IS NOT NULL AS has_password, first_name, last_name FROM users WHERE id = $1',
    [userId],
  );
  return (
    row && {
      id: row.id,
      username: row.username,
      email: row.email,
      pendingEmail: row.pending_email,
      hasPassword: row.has_password,
      firstName: row.first_name,
      lastName: row.last_name,
    }
  );
}

export async function findPasswordHash(tx: Queries, userId: string): Promise<string | null> {
  const row = await tx.one<{ password_hash: string | null }>('SELECT password_hash FROM users WHERE id = $1', [userId]);
  return row?.password_hash ?? null;
}

export async function setPendingEmail(tx: Queries, userId: string, email: string | null): Promise<void> {
  await tx.query('UPDATE users SET pending_email = $2 WHERE id = $1', [userId, email]);
}

export async function applyPendingEmail(tx: Queries, userId: string): Promise<{ previousEmail: string; newEmail: string; firstName: string } | null> {
  const row = await tx.one<{ previous_email: string; new_email: string; first_name: string }>(
    `UPDATE users SET email = pending_email, pending_email = NULL
     FROM (SELECT id, email AS previous_email FROM users WHERE id = $1 FOR UPDATE) previous
     WHERE users.id = previous.id AND users.pending_email IS NOT NULL
     RETURNING previous.previous_email, users.email AS new_email, users.first_name`,
    [userId],
  );
  return row && { previousEmail: row.previous_email, newEmail: row.new_email, firstName: row.first_name };
}

export async function deleteUser(tx: Queries, userId: string): Promise<void> {
  await tx.query('DELETE FROM users WHERE id = $1', [userId]);
}
