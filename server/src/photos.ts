import type { Queries } from './db.ts';

export function photoUrl(id: string): string {
  return `/api/photos/${id}`;
}

export const MAX_PHOTOS = 5;

async function lockPhotosOf(tx: Queries, userId: string): Promise<void> {
  await tx.query('SELECT 1 FROM profiles WHERE user_id = $1 FOR UPDATE', [userId]);
}

export async function insertPhoto(tx: Queries, userId: string): Promise<string | null> {
  await lockPhotosOf(tx, userId);
  const count = await tx.one<{ count: number }>('SELECT count(*)::int AS count FROM photos WHERE user_id = $1', [userId]);
  if ((count?.count ?? 0) >= MAX_PHOTOS) return null;
  const row = await tx.one<{ id: string }>(
    `INSERT INTO photos (user_id, is_profile_picture)
     VALUES ($1, NOT EXISTS (SELECT 1 FROM photos WHERE user_id = $1 AND is_profile_picture))
     RETURNING id`,
    [userId],
  );
  if (row === null) throw new Error('Insert returned no row');
  return row.id;
}

export async function photoExists(db: Queries, id: string): Promise<boolean> {
  return (await db.one('SELECT 1 FROM photos WHERE id = $1', [id])) !== null;
}

export async function deletePhoto(tx: Queries, userId: string, id: string): Promise<boolean> {
  await lockPhotosOf(tx, userId);
  const removed = await tx.one<{ is_profile_picture: boolean }>(
    'DELETE FROM photos WHERE id = $1 AND user_id = $2 RETURNING is_profile_picture',
    [id, userId],
  );
  if (removed === null) return false;
  if (removed.is_profile_picture) {
    await tx.query(
      `UPDATE photos SET is_profile_picture = true
       WHERE id = (SELECT id FROM photos WHERE user_id = $1 ORDER BY created_at, id LIMIT 1)`,
      [userId],
    );
  }
  return true;
}

export async function setProfilePicture(tx: Queries, userId: string, id: string): Promise<boolean> {
  await lockPhotosOf(tx, userId);
  if ((await tx.one('SELECT 1 FROM photos WHERE id = $1 AND user_id = $2', [id, userId])) === null) return false;
  await tx.query('UPDATE photos SET is_profile_picture = false WHERE user_id = $1 AND is_profile_picture AND id <> $2', [userId, id]);
  await tx.query('UPDATE photos SET is_profile_picture = true WHERE id = $1', [id]);
  return true;
}

export async function photoIdsOf(tx: Queries, userId: string): Promise<string[]> {
  return (await tx.many<{ id: string }>('SELECT id FROM photos WHERE user_id = $1', [userId])).map(({ id }) => id);
}
