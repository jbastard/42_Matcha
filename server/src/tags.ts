import { MAX_TAGS } from '@matcha/shared/validation.ts';
import type { Queries } from './db.ts';

const MAX_SUGGESTIONS = 10;

export async function replaceTags(tx: Queries, userId: string, names: string[]): Promise<void> {
  if (names.length < 1 || names.length > MAX_TAGS) throw new Error(`A profile holds 1 to ${MAX_TAGS} tags, got ${names.length}`);
  await tx.query('SELECT 1 FROM profiles WHERE user_id = $1 FOR UPDATE', [userId]);
  await tx.query('INSERT INTO tags (name) SELECT unnest($1::text[]) ON CONFLICT (name) DO NOTHING', [names]);
  await tx.query('DELETE FROM profile_tags WHERE user_id = $1', [userId]);
  await tx.query('INSERT INTO profile_tags (user_id, tag_id) SELECT $1, id FROM tags WHERE name = ANY($2::text[])', [userId, names]);
}

export async function findTagsByPrefix(db: Queries, prefix: string): Promise<string[]> {
  const rows = await db.many<{ name: string }>(
    `SELECT tags.name FROM tags LEFT JOIN profile_tags ON profile_tags.tag_id = tags.id
     WHERE tags.name LIKE $1 || '%'
     GROUP BY tags.id
     ORDER BY count(profile_tags.user_id) DESC, tags.name
     LIMIT $2`,
    [prefix, MAX_SUGGESTIONS],
  );
  return rows.map(({ name }) => name);
}
