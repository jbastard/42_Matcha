import type { Gender, Photo, Result } from './common.ts';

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
    location: { label: string; source: 'gps' | 'manual'; updatedAt: string } | null;
    popularityScore: number;
  };
  profileComplete: boolean;
};

export type PasswordChangeBody = { currentPassword: string; newPassword: string };
export type PasswordChangeResponse = Result;

export type EmailChangeBody = { email: string; currentPassword: string };
export type EmailChangeResponse = Result<{ me: Me }>;

export type DeleteAccountBody = { currentPassword: string };
export type DeleteAccountResponse = Result;
