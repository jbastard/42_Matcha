export type ApiError = {
  code: string;
  message: string;
  fields?: Record<string, string>;
};

export type Result<T = unknown> = ({ ok: true } & T) | { ok: false; error: ApiError };

export type HealthResponse = {
  status: 'ok' | 'error';
  version: string;
};

export type Gender = 'man' | 'woman';

export type UserRef = { id: string; username: string; profilePictureUrl: string | null };

export type Photo = { id: string; url: string; isProfilePicture: boolean };

export type Counts = { unreadConversations: number; unreadNotifications: number };
