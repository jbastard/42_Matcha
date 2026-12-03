import type { Db } from '../src/db.ts';
import { now } from '../src/clock.ts';
import { hashPassword } from '../src/password.ts';
import { insertEmptyProfile, recomputeCompleteness } from '../src/profiles.ts';
import { insertUser, markVerified } from '../src/users.ts';
import { STRONG_PASSWORD, uniqueEmail, uniqueUsername } from './identities.ts';

export type TestUser = {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  password: string;
};

export type UserOverrides = Partial<Omit<TestUser, 'id'>> & { verified?: boolean; createdAt?: Date };

export async function createUser(db: Db, { verified = true, createdAt = now(), ...overrides }: UserOverrides = {}): Promise<TestUser> {
  const user = {
    username: uniqueUsername(),
    email: uniqueEmail(),
    firstName: 'Alice',
    lastName: 'Martin',
    password: STRONG_PASSWORD,
    ...overrides,
  };
  const id = await db.transaction(async (tx) => {
    const userId = await insertUser(tx, { ...user, passwordHash: await hashPassword(user.password), createdAt });
    await insertEmptyProfile(tx, userId);
    if (verified) await markVerified(tx, userId, createdAt);
    return userId;
  });
  return { id, ...user };
}

export async function completeProfile(db: Db, user: Pick<TestUser, 'id'>): Promise<{ photoId: string }> {
  return db.transaction(async (tx) => {
    await tx.query(
      `UPDATE profiles SET gender = 'woman', biography = 'Hello there.', birth_date = '1995-04-12',
         location = ST_SetSRID(ST_MakePoint(2.3215, 48.8838), 4326)::geography,
         location_label = 'Batignolles, Paris', location_source = 'manual', location_updated_at = '2026-01-02T03:04:05Z'
       WHERE user_id = $1`,
      [user.id],
    );
    await tx.query("INSERT INTO tags (name) VALUES ('hiking') ON CONFLICT (name) DO NOTHING");
    await tx.query("INSERT INTO profile_tags (user_id, tag_id) SELECT $1, id FROM tags WHERE name = 'hiking'", [user.id]);
    const photo = await tx.one<{ id: string }>('INSERT INTO photos (user_id, is_profile_picture) VALUES ($1, true) RETURNING id', [user.id]);
    if (!photo) throw new Error('Insert returned no row');
    await recomputeCompleteness(tx, user.id);
    return { photoId: photo.id };
  });
}
