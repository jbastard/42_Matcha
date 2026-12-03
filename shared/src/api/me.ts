import type { ApiError, Gender, Photo, Result } from './common.ts';

export type Me = {
  id: string;
  username: string;
  email: string;
  pendingEmail: string | null;
  hasPassword: boolean;
  firstName: string;
  lastName: string;
  profile: {
    gender: Gender | null;
    interestedIn: Gender[];
    biography: string | null;
    birthDate: string | null;
    tags: string[];
    photos: Photo[];
    location: { label: string; source: LocationSource; updatedAt: string } | null;
    popularityScore: number;
  };
  profileComplete: boolean;
};

export type ProfilePatchBody = Partial<{
  firstName: string;
  lastName: string;
  gender: Gender;
  interestedIn: Gender[];
  biography: string;
  birthDate: string;
}>;

export type ProfilePatchResponse = Me | { ok: false; error: ApiError };

export type TagsBody = { tags: string[] };
export type TagsResponse = Me | { ok: false; error: ApiError };

export type TagSuggestionsQuery = { prefix: string };
export type TagSuggestionsResponse = string[] | { ok: false; error: ApiError & { code: 'rate_limited' } };

export type PhotoUploadResponse = Result<{ me: Me }>;

export type ProfilePictureBody = { photoId: string };

export type LocationSource = 'gps' | 'manual';
export type LocationCandidate = { label: string; lat: number; lng: number };
export type LocationSearchQuery = { q: string };
export type LocationSearchResponse = Result<{ candidates: LocationCandidate[] }>;
export type LocationBody = { source: LocationSource; lat: number; lng: number };
export type LocationResponse = Result<{ me: Me }>;

export type PasswordChangeBody = { currentPassword: string; newPassword: string };
export type PasswordChangeResponse = Result;

export type EmailChangeBody = { email: string; currentPassword: string };
export type EmailChangeResponse = Result<{ me: Me }>;

export type DeleteAccountBody = { currentPassword: string };
export type DeleteAccountResponse = Result;
