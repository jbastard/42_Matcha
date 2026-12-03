import type { Queries } from './db.ts';

export function photoUrl(id: string): string {
  return `/api/photos/${id}`;
}

export async function insertPhoto(tx: Queries, userId: string): Promise<string> {
  await tx.query('SELECT 1 FROM profiles WHERE user_id = $1 FOR UPDATE', [userId]);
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
