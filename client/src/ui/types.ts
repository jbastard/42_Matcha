import type { LocationSource } from '@matcha/shared/api/me.ts';

export type Gender = 'man' | 'woman';

export type DistanceBand = 'near' | 'mid' | 'far';

export type UserRef = { id: string; username: string; profilePictureUrl: string | null };

export type Photo = { id: string; url: string; isProfilePicture: boolean };

export type Counts = { unreadConversations: number; unreadNotifications: number };

export type ProfileCardData = UserRef & {
  firstName: string;
  age: number;
  locationLabel: string;
  distanceBand: DistanceBand;
  popularityScore: number;
  commonTagsCount: number;
};

export type Relation = { crushedByMe: boolean; crushedMe: boolean; connected: boolean };

export type Presence = { online: boolean; lastSeenAt: string | null };

export type NotificationType =
  | 'crush'
  | 'connection'
  | 'visit'
  | 'message'
  | 'uncrush'
  | 'meetup_proposed'
  | 'meetup_accepted'
  | 'meetup_declined'
  | 'meetup_cancelled'
  | 'call_missed';

export type NotificationData = {
  id: string;
  type: NotificationType;
  actor: UserRef;
  createdAt: string;
  read: boolean;
};

export type ConversationSummary = {
  id: string;
  other: UserRef & Presence;
  lastMessage: { body: string; sentByMe: boolean; createdAt: string } | null;
  unread: boolean;
};

export type MessageData = { id: string; body: string; createdAt: string; mine: boolean };

export type ProfileDetailData = ProfileCardData & {
  lastName: string;
  gender: Gender;
  interestedIn: Gender[];
  biography: string;
  tags: string[];
  photos: Photo[];
  distanceKm: number;
  relation: Relation;
  conversationId: string | null;
} & Presence;

export type LocationData = { label: string; source: LocationSource; updatedAt: string };

export type MeData = {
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
    location: LocationData | null;
    popularityScore: number;
  };
};

export type BlockedUserData = UserRef & { firstName: string; blockedAt: string; reported: boolean };

export type LocationCandidate = { label: string; lat: number; lng: number };

export type SortKey = 'age' | 'distance' | 'popularity' | 'tags';

export type SortOrder = 'asc' | 'desc';

export type Sort = { key: SortKey; order: SortOrder } | null;

export type Criteria = {
  ageMin: number;
  ageMax: number;
  distanceMax: number | null;
  popularityMin: number;
  popularityMax: number;
  tagsMin: number;
  tags: string[];
};

export type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

export type MeetupStatus = 'proposed' | 'accepted' | 'declined' | 'cancelled' | 'expired' | 'past';

export type MeetupData = {
  id: string;
  role: 'proposer' | 'invitee';
  other: UserRef;
  conversationId: string;
  startsAt: string;
  place: { label: string; lat: number; lng: number };
  note: string | null;
  status: MeetupStatus;
  cancelledBy: 'me' | 'other' | 'connection' | null;
  createdAt: string;
};

export type CallKind = 'audio' | 'video';

export type Provider = '42' | 'github';
