import type { MapPoint } from '../ui/MapView.tsx';
import type { MeetupData } from '../ui/types.ts';
import { HUGO, KARIM, LEA, minutesAgo, NOOR, refOf } from './people.ts';

export const LE_HAVRE = { lat: 49.49, lng: 0.11 };

export const MAP_POINTS: MapPoint[] = [
  { id: LEA.id, lat: 49.49, lng: 0.11 },
  { id: 'person2', lat: 49.49, lng: 0.11 },
  { id: 'person3', lat: 49.5, lng: 0.12 },
  { id: 'person4', lat: 49.51, lng: 0.09 },
  { id: 'person5', lat: 49.48, lng: 0.14 },
  { id: 'person6', lat: 49.48, lng: 0.14 },
  { id: 'person7', lat: 49.48, lng: 0.14 },
  { id: 'person8', lat: 49.53, lng: 0.2 },
  { id: 'person9', lat: 49.46, lng: 0.05 },
  { id: 'person10', lat: 49.42, lng: 0.23 },
  { id: 'person11', lat: 49.55, lng: 0.02 },
  { id: 'person12', lat: 49.5, lng: 0.16 },
];

const CAFE = { label: 'Cafe du Port, Quai de Southampton, Le Havre', lat: 49.4859, lng: 0.1067 };
const PARK = { label: 'Jardins Suspendus, Le Havre', lat: 49.5011, lng: 0.1148 };
const MUSEUM = { label: 'MuMa, Boulevard Clemenceau, Le Havre', lat: 49.4866, lng: 0.1002 };

export const PLACE_CANDIDATES = [CAFE, PARK, MUSEUM];

function inDays(days: number): string {
  return minutesAgo(-days * 24 * 60);
}

export const MEETUP_SENT: MeetupData = {
  id: 'mt1',
  role: 'proposer',
  other: refOf(LEA),
  conversationId: 'c1',
  startsAt: inDays(3),
  place: CAFE,
  note: 'The terrace if the sun is out, inside otherwise.',
  status: 'proposed',
  cancelledBy: null,
  createdAt: minutesAgo(30),
};

export const MEETUP_RECEIVED: MeetupData = { ...MEETUP_SENT, id: 'mt2', role: 'invitee', note: 'I know a great bench there.', place: PARK };

export const MEETUP_ACCEPTED: MeetupData = { ...MEETUP_SENT, id: 'mt3', status: 'accepted', note: null };

export const UPCOMING_MEETUPS: MeetupData[] = [
  MEETUP_RECEIVED,
  { ...MEETUP_ACCEPTED, id: 'mt4', other: refOf(KARIM), conversationId: 'c2', startsAt: inDays(5), place: MUSEUM },
];

export const PAST_MEETUPS: MeetupData[] = [
  { ...MEETUP_ACCEPTED, id: 'mt5', status: 'past', startsAt: inDays(-2) },
  { ...MEETUP_SENT, id: 'mt6', other: refOf(NOOR), status: 'declined', startsAt: inDays(-4), place: MUSEUM },
  { ...MEETUP_SENT, id: 'mt7', other: refOf(KARIM), status: 'cancelled', cancelledBy: 'me', startsAt: inDays(-6) },
  { ...MEETUP_RECEIVED, id: 'mt8', other: refOf(NOOR), status: 'cancelled', cancelledBy: 'other', startsAt: inDays(-9) },
  { ...MEETUP_ACCEPTED, id: 'mt9', other: refOf(HUGO), status: 'cancelled', cancelledBy: 'connection', startsAt: inDays(-12) },
  { ...MEETUP_RECEIVED, id: 'mt10', other: refOf(HUGO), status: 'expired', startsAt: inDays(-15), place: CAFE },
];
