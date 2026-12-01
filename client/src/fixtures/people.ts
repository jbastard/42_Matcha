import amaraUrl from './photos/female-29.jpg';
import leaUrl from './photos/female-8.jpg';
import noorUrl from './photos/female-71.jpg';
import hugoUrl from './photos/male-12.jpg';
import karimUrl from './photos/male-37.jpg';
import tomUrl from './photos/male-64.jpg';
import type {
  ConversationSummary,
  MessageData,
  NotificationData,
  Photo,
  ProfileCardData,
  UserRef,
} from '../ui/types.ts';

export const NOW = new Date('2026-11-30T18:00:00+01:00');

export function minutesAgo(minutes: number): string {
  return new Date(NOW.getTime() - minutes * 60_000).toISOString();
}

export const PHOTOS = { lea: leaUrl, amara: amaraUrl, noor: noorUrl, hugo: hugoUrl, karim: karimUrl, tom: tomUrl };

export const PROFILES: ProfileCardData[] = [
  {
    id: '0193f1a0-0000-7000-8000-000000000001',
    username: 'lea.martin',
    profilePictureUrl: leaUrl,
    firstName: 'Lea',
    age: 27,
    locationLabel: 'Le Havre',
    distanceBand: 'near',
    popularityScore: 72,
    commonTagsCount: 3,
  },
  {
    id: '0193f1a0-0000-7000-8000-000000000002',
    username: 'karim_b',
    profilePictureUrl: karimUrl,
    firstName: 'Karim',
    age: 34,
    locationLabel: 'Honfleur',
    distanceBand: 'mid',
    popularityScore: 48,
    commonTagsCount: 1,
  },
  {
    id: '0193f1a0-0000-7000-8000-000000000003',
    username: 'amara',
    profilePictureUrl: amaraUrl,
    firstName: 'Amara',
    age: 41,
    locationLabel: 'Rouen',
    distanceBand: 'far',
    popularityScore: 91,
    commonTagsCount: 0,
  },
  {
    id: '0193f1a0-0000-7000-8000-000000000004',
    username: 'hugo.d',
    profilePictureUrl: hugoUrl,
    firstName: 'Hugo',
    age: 23,
    locationLabel: 'Fecamp',
    distanceBand: 'mid',
    popularityScore: 35,
    commonTagsCount: 5,
  },
  {
    id: '0193f1a0-0000-7000-8000-000000000005',
    username: 'noor',
    profilePictureUrl: noorUrl,
    firstName: 'Noor',
    age: 30,
    locationLabel: 'Etretat',
    distanceBand: 'mid',
    popularityScore: 64,
    commonTagsCount: 2,
  },
  {
    id: '0193f1a0-0000-7000-8000-000000000006',
    username: 'tom.leroy',
    profilePictureUrl: null,
    firstName: 'Tom',
    age: 52,
    locationLabel: 'Le Havre',
    distanceBand: 'near',
    popularityScore: 12,
    commonTagsCount: 1,
  },
];

export const [LEA, KARIM, AMARA, HUGO, NOOR, TOM] = PROFILES;

export function refOf(profile: ProfileCardData): UserRef {
  return { id: profile.id, username: profile.username, profilePictureUrl: profile.profilePictureUrl };
}

export const ME: UserRef = { id: '0193f1a0-0000-7000-8000-0000000000ff', username: 'sam.k', profilePictureUrl: tomUrl };

export const MY_PHOTOS: Photo[] = [
  { id: 'p1', url: tomUrl, isProfilePicture: true },
  { id: 'p2', url: hugoUrl, isProfilePicture: false },
  { id: 'p3', url: karimUrl, isProfilePicture: false },
];

export const LEA_PHOTOS: Photo[] = [
  { id: 'l1', url: leaUrl, isProfilePicture: true },
  { id: 'l2', url: noorUrl, isProfilePicture: false },
  { id: 'l3', url: amaraUrl, isProfilePicture: false },
];

export const TAGS = ['vegan', 'hiking', 'jazz', 'photography', 'boardgames', 'sailing', 'cinema', 'climbing'];

export const NOTIFICATIONS: NotificationData[] = [
  { id: 'n1', type: 'connection', actor: refOf(LEA), createdAt: minutesAgo(4), read: false },
  { id: 'n2', type: 'message', actor: refOf(KARIM), createdAt: minutesAgo(26), read: false },
  { id: 'n3', type: 'crush', actor: refOf(NOOR), createdAt: minutesAgo(90), read: false },
  { id: 'n4', type: 'visit', actor: refOf(TOM), createdAt: minutesAgo(60 * 5), read: true },
  { id: 'n5', type: 'uncrush', actor: refOf(HUGO), createdAt: minutesAgo(60 * 30), read: true },
];

export const CONVERSATIONS: ConversationSummary[] = [
  {
    id: 'c1',
    other: { ...refOf(LEA), online: true, lastSeenAt: null },
    lastMessage: { body: 'Coffee by the beach on Saturday?', sentByMe: false, createdAt: minutesAgo(3) },
    unread: true,
  },
  {
    id: 'c2',
    other: { ...refOf(KARIM), online: false, lastSeenAt: minutesAgo(120) },
    lastMessage: { body: 'Ha, same playlist on repeat here.', sentByMe: true, createdAt: minutesAgo(60 * 20) },
    unread: false,
  },
  {
    id: 'c3',
    other: { ...refOf(TOM), online: false, lastSeenAt: minutesAgo(60 * 50) },
    lastMessage: null,
    unread: false,
  },
];

export const MESSAGES: MessageData[] = [
  { id: 'm1', body: 'Hi Lea! I saw you like sailing too.', createdAt: minutesAgo(40), mine: true },
  { id: 'm2', body: 'Hey! Yes, every summer since I was a kid. You?', createdAt: minutesAgo(35), mine: false },
  {
    id: 'm3',
    body: 'Only a couple of times, but I loved it.\nStill learning the knots.',
    createdAt: minutesAgo(30),
    mine: true,
  },
  { id: 'm4', body: 'Coffee by the beach on Saturday?', createdAt: minutesAgo(3), mine: false },
];
