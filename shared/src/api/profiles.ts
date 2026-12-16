import type { Gender, Photo, Result, UserRef } from './common.ts';

export type DistanceBand = 'near' | 'mid' | 'far';

export type ProfileCard = UserRef & {
  firstName: string;
  age: number;
  locationLabel: string;
  distanceBand: DistanceBand;
  popularityScore: number;
  commonTagsCount: number;
};

export type Relation = {
  crushedByMe: boolean;
  crushedMe: boolean;
  connected: boolean;
  conversationId: string | null;
};

export type ProfileDetail = ProfileCard & {
  lastName: string;
  gender: Gender;
  interestedIn: Gender[];
  biography: string;
  tags: string[];
  photos: Photo[];
  distanceKm: number;
  online: boolean;
  lastSeenAt: string | null;
  relation: Relation;
};

export type ProfileResponse = Result<{ profile: ProfileDetail }>;
