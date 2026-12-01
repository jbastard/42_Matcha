import type { BlockedUserData, Criteria, LocationCandidate, MeData, ProfileDetailData } from '../ui/types.ts';
import { AMARA, HUGO, KARIM, LEA, LEA_PHOTOS, ME, minutesAgo, MY_PHOTOS, NOOR, PROFILES, TOM } from './people.ts';

export const LEA_DETAIL: ProfileDetailData = {
  ...LEA,
  lastName: 'Martin',
  gender: 'woman',
  interestedIn: ['man', 'woman'],
  biography: 'Sailor in summer, jazz in winter.\nI make a decent shakshuka and a terrible pun every day.',
  tags: ['sailing', 'jazz', 'vegan', 'photography', 'cinema'],
  photos: LEA_PHOTOS,
  distanceKm: 4,
  online: false,
  lastSeenAt: minutesAgo(25),
  relation: { crushedByMe: false, crushedMe: false, connected: false },
  conversationId: null,
};

export const MY_TAGS = ['sailing', 'jazz', 'cinema', 'climbing'];

export const MY_ACCOUNT: MeData = {
  id: ME.id,
  username: ME.username,
  email: 'sam.k@example.com',
  pendingEmail: null,
  hasPassword: true,
  firstName: 'Sam',
  lastName: 'Kowalski',
  profile: {
    gender: 'man',
    interestedIn: ['woman'],
    biography: 'Weekend climber, weekday baker. Looking forward to a good conversation over coffee.',
    birthDate: '1995-04-12',
    tags: MY_TAGS,
    photos: MY_PHOTOS,
    location: { label: 'Le Havre, Saint-Vincent', source: 'gps', updatedAt: minutesAgo(60 * 24 * 3) },
    popularityScore: 58,
  },
};

export const NEW_ACCOUNT: MeData = {
  ...MY_ACCOUNT,
  profile: {
    gender: null,
    interestedIn: [],
    biography: null,
    birthDate: null,
    tags: [],
    photos: [],
    location: null,
    popularityScore: 0,
  },
};

export const BLOCKED_USERS: BlockedUserData[] = [
  { id: HUGO.id, username: HUGO.username, profilePictureUrl: HUGO.profilePictureUrl, firstName: HUGO.firstName, blockedAt: minutesAgo(60 * 24 * 2), reported: false },
  { id: TOM.id, username: TOM.username, profilePictureUrl: TOM.profilePictureUrl, firstName: TOM.firstName, blockedAt: minutesAgo(60 * 24 * 40), reported: true },
];

export const VISITS = [
  { profile: NOOR, at: minutesAgo(12) },
  { profile: KARIM, at: minutesAgo(60 * 3) },
  { profile: AMARA, at: minutesAgo(60 * 26) },
  { profile: TOM, at: minutesAgo(60 * 24 * 6) },
];

export const CRUSHES_RECEIVED = [
  { profile: NOOR, at: minutesAgo(90) },
  { profile: HUGO, at: minutesAgo(60 * 24 * 3) },
];

export const SUGGESTIONS = PROFILES;

export const DEFAULT_CRITERIA: Criteria = {
  ageMin: 18,
  ageMax: 99,
  distanceMax: null,
  popularityMin: 0,
  popularityMax: 100,
  tagsMin: 0,
  tags: [],
};

export const NARROW_CRITERIA: Criteria = { ...DEFAULT_CRITERIA, ageMin: 25, ageMax: 35, distanceMax: 20, tags: ['sailing'] };

export const LOCATION_CANDIDATES: LocationCandidate[] = [
  { label: 'Le Havre, Saint-Vincent', lat: 49.4897, lng: 0.1036 },
  { label: 'Le Havre, Sanvic', lat: 49.5032, lng: 0.0884 },
  { label: 'Le Havre, Graville', lat: 49.4911, lng: 0.1547 },
];
