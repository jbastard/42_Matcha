import type { Counts, UserRef } from './common.ts';

export type SessionUser = {
  version: string;
  user: UserRef;
  profileComplete: boolean;
  counts: Counts;
};

export type SessionResponse = { version: string; user: null } | SessionUser;
