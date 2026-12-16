import type { Gender, Photo } from '@matcha/shared/api/common.ts';
import type { LocationBody, LocationSource, Me, ProfilePatchBody } from '@matcha/shared/api/me.ts';
import type { Queries } from './db.ts';

type ProfileColumn = 'gender' | 'biography' | 'birth_date';
type UserColumn = 'first_name' | 'last_name';

const PROFILE_COLUMNS: Record<'gender' | 'biography' | 'birthDate', ProfileColumn> = {
  gender: 'gender',
  biography: 'biography',
  birthDate: 'birth_date',
};

const USER_COLUMNS: Record<'firstName' | 'lastName', UserColumn> = {
  firstName: 'first_name',
  lastName: 'last_name',
};

export type Profile = Me['profile'] & { complete: boolean };

export function photoUrl(id: string): string {
  return `/api/photos/${id}`;
}

export async function lockProfile(tx: Queries, userId: string): Promise<void> {
  await tx.query('SELECT 1 FROM profiles WHERE user_id = $1 FOR UPDATE', [userId]);
}

export async function insertEmptyProfile(tx: Queries, userId: string): Promise<void> {
  await tx.query('INSERT INTO profiles (user_id) VALUES ($1)', [userId]);
}

type Assignment = [column: UserColumn | ProfileColumn | 'seeks_men' | 'seeks_women', value: unknown];

async function updateRow(tx: Queries, table: 'users' | 'profiles', key: 'id' | 'user_id', userId: string, assignments: Assignment[]): Promise<void> {
  if (assignments.length === 0) return;
  const set = assignments.map(([column], index) => `${column} = $${index + 2}`).join(', ');
  await tx.query(`UPDATE ${table} SET ${set} WHERE ${key} = $1`, [userId, ...assignments.map(([, value]) => value)]);
}

export async function updateProfile(tx: Queries, userId: string, patch: ProfilePatchBody): Promise<void> {
  const userAssignments: Assignment[] = [];
  const profileAssignments: Assignment[] = [];
  for (const [field, column] of Object.entries(USER_COLUMNS)) {
    const value = patch[field as keyof typeof USER_COLUMNS];
    if (value !== undefined) userAssignments.push([column, value]);
  }
  for (const [field, column] of Object.entries(PROFILE_COLUMNS)) {
    const value = patch[field as keyof typeof PROFILE_COLUMNS];
    if (value !== undefined) profileAssignments.push([column, value]);
  }
  if (patch.interestedIn !== undefined) {
    profileAssignments.push(['seeks_men', patch.interestedIn.includes('man')], ['seeks_women', patch.interestedIn.includes('woman')]);
  }
  await updateRow(tx, 'users', 'id', userId, userAssignments);
  await updateRow(tx, 'profiles', 'user_id', userId, profileAssignments);
}

export async function setLocation(tx: Queries, userId: string, { source, lat, lng }: LocationBody, label: string, at: Date): Promise<void> {
  await tx.query(
    `UPDATE profiles SET location = ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography,
       location_label = $4, location_source = $5, location_updated_at = $6
     WHERE user_id = $1`,
    [userId, lng, lat, label, source, at],
  );
}

export async function recomputeCompleteness(tx: Queries, userId: string): Promise<void> {
  await tx.query(
    `UPDATE profiles SET is_complete =
       gender IS NOT NULL AND biography IS NOT NULL AND birth_date IS NOT NULL AND location IS NOT NULL
       AND (SELECT count(*) FROM profile_tags WHERE user_id = $1) BETWEEN 1 AND 10
       AND EXISTS (SELECT 1 FROM photos WHERE user_id = $1 AND is_profile_picture)
     WHERE user_id = $1`,
    [userId],
  );
}

export function interestedIn({ seeks_men, seeks_women }: { seeks_men: boolean; seeks_women: boolean }): Gender[] {
  return [...(seeks_men ? ['man' as const] : []), ...(seeks_women ? ['woman' as const] : [])];
}

export async function findTagNames(tx: Queries, userId: string): Promise<string[]> {
  const rows = await tx.many<{ name: string }>(
    'SELECT tags.name FROM profile_tags JOIN tags ON tags.id = profile_tags.tag_id WHERE profile_tags.user_id = $1 ORDER BY tags.name',
    [userId],
  );
  return rows.map(({ name }) => name);
}

export async function findPhotos(tx: Queries, userId: string): Promise<Photo[]> {
  const rows = await tx.many<{ id: string; is_profile_picture: boolean }>(
    'SELECT id, is_profile_picture FROM photos WHERE user_id = $1 ORDER BY created_at, id',
    [userId],
  );
  return rows.map((photo) => ({ id: photo.id, url: photoUrl(photo.id), isProfilePicture: photo.is_profile_picture }));
}

export async function findProfile(tx: Queries, userId: string): Promise<Profile | null> {
  const row = await tx.one<{
    gender: Gender | null;
    seeks_men: boolean;
    seeks_women: boolean;
    biography: string | null;
    birth_date: string | null;
    location_label: string | null;
    location_source: LocationSource | null;
    location_updated_at: Date | null;
    popularity_score: number;
    is_complete: boolean;
  }>(
    `SELECT gender, seeks_men, seeks_women, biography, birth_date::text AS birth_date,
            location_label, location_source, location_updated_at, popularity_score, is_complete
     FROM profiles WHERE user_id = $1`,
    [userId],
  );
  if (row === null) return null;
  return {
    gender: row.gender,
    interestedIn: interestedIn(row),
    biography: row.biography,
    birthDate: row.birth_date,
    tags: await findTagNames(tx, userId),
    photos: await findPhotos(tx, userId),
    location:
      row.location_label !== null && row.location_source !== null && row.location_updated_at !== null
        ? { label: row.location_label, source: row.location_source, updatedAt: row.location_updated_at.toISOString() }
        : null,
    popularityScore: row.popularity_score,
    complete: row.is_complete,
  };
}
