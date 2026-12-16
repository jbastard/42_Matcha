import type { Gender } from '@matcha/shared/api/common.ts';
import type { DistanceBand, ProfileCard, ProfileDetail } from '@matcha/shared/api/profiles.ts';
import type { Queries } from './db.ts';
import { findPhotos, findTagNames, interestedIn, photoUrl } from './profiles.ts';
import { CANDIDATE, VIEWER, VISIBLE_TO_VIEWER } from './visibility.ts';

const NEAR_METRES = 10_000;
const MID_METRES = 50_000;

export function distanceBand(metres: number): DistanceBand {
  if (metres < NEAR_METRES) return 'near';
  if (metres < MID_METRES) return 'mid';
  return 'far';
}

type CardRow = {
  id: string;
  username: string;
  profile_picture_id: string | null;
  first_name: string;
  age: number;
  location_label: string;
  distance_m: number;
  popularity_score: number;
  common_tags_count: number;
};

const CARD_COLUMNS = `users.id, users.username, users.first_name,
  (SELECT photos.id FROM photos WHERE photos.user_id = ${CANDIDATE}.user_id AND photos.is_profile_picture) AS profile_picture_id,
  date_part('year', age(($3::timestamptz AT TIME ZONE 'Europe/Paris')::date, ${CANDIDATE}.birth_date))::int AS age,
  ${CANDIDATE}.location_label,
  ST_Distance(${VIEWER}.location, ${CANDIDATE}.location) AS distance_m,
  ${CANDIDATE}.popularity_score,
  (SELECT count(*)::int FROM profile_tags AS mine
     JOIN profile_tags AS theirs ON theirs.tag_id = mine.tag_id AND theirs.user_id = ${CANDIDATE}.user_id
   WHERE mine.user_id = ${VIEWER}.user_id) AS common_tags_count`;

function toProfileCard(row: CardRow): ProfileCard {
  return {
    id: row.id,
    username: row.username,
    profilePictureUrl: row.profile_picture_id === null ? null : photoUrl(row.profile_picture_id),
    firstName: row.first_name,
    age: row.age,
    locationLabel: row.location_label,
    distanceBand: distanceBand(row.distance_m),
    popularityScore: row.popularity_score,
    commonTagsCount: row.common_tags_count,
  };
}

type DetailRow = CardRow & {
  last_name: string;
  gender: Gender;
  seeks_men: boolean;
  seeks_women: boolean;
  biography: string;
  last_seen_at: Date | null;
  crushed_by_me: boolean;
  crushed_me: boolean;
};

export async function findProfileDetail(tx: Queries, viewerId: string, targetId: string, at: Date): Promise<ProfileDetail | null> {
  const row = await tx.one<DetailRow>(
    `SELECT ${CARD_COLUMNS},
       users.last_name, users.last_seen_at,
       ${CANDIDATE}.gender, ${CANDIDATE}.seeks_men, ${CANDIDATE}.seeks_women, ${CANDIDATE}.biography,
       EXISTS (SELECT 1 FROM crushes WHERE sender_id = ${VIEWER}.user_id AND recipient_id = ${CANDIDATE}.user_id) AS crushed_by_me,
       EXISTS (SELECT 1 FROM crushes WHERE sender_id = ${CANDIDATE}.user_id AND recipient_id = ${VIEWER}.user_id) AS crushed_me
     FROM profiles AS ${VIEWER}
     JOIN profiles AS ${CANDIDATE} ON ${CANDIDATE}.user_id = $2
     JOIN users ON users.id = ${CANDIDATE}.user_id
     WHERE ${VIEWER}.user_id = $1 AND ${VISIBLE_TO_VIEWER}`,
    [viewerId, targetId, at],
  );
  if (row === null) return null;
  return {
    ...toProfileCard(row),
    lastName: row.last_name,
    gender: row.gender,
    interestedIn: interestedIn(row),
    biography: row.biography,
    tags: await findTagNames(tx, targetId),
    photos: await findPhotos(tx, targetId),
    distanceKm: Math.round(row.distance_m / 1000),
    online: false,
    lastSeenAt: row.last_seen_at?.toISOString() ?? null,
    relation: {
      crushedByMe: row.crushed_by_me,
      crushedMe: row.crushed_me,
      connected: row.crushed_by_me && row.crushed_me,
      conversationId: null,
    },
  };
}
