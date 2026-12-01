import type { DistanceBand } from './types.ts';

const RELATIVE = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const DAY_AND_TIME = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
const TIME = new Intl.DateTimeFormat('en', { timeStyle: 'short' });

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

export function relativeTime(iso: string, now: Date = new Date()): string {
  const seconds = (new Date(iso).getTime() - now.getTime()) / 1000;
  for (const [unit, length] of UNITS) {
    if (Math.abs(seconds) >= length) return RELATIVE.format(Math.round(seconds / length), unit);
  }
  return 'just now';
}

export function dayAndTime(iso: string): string {
  return DAY_AND_TIME.format(new Date(iso));
}

export function timeOfDay(iso: string): string {
  return TIME.format(new Date(iso));
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export const DISTANCE_BANDS: Record<DistanceBand, string> = {
  near: 'Under 10 km',
  mid: '10 to 50 km',
  far: '50 km or more',
};

export function commonTagsLabel(count: number): string {
  if (count === 0) return 'No Common Tags';
  return count === 1 ? '1 Common Tag' : `${count} Common Tags`;
}
