import type { Db } from '../src/db.ts';
import { now } from '../src/clock.ts';
import { hashPassword } from '../src/password.ts';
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
    if (verified) await markVerified(tx, userId, createdAt);
    return userId;
  });
  return { id, ...user };
}
