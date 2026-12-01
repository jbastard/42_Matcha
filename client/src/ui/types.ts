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

export type NotificationType = 'crush' | 'connection' | 'visit' | 'message' | 'uncrush';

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
