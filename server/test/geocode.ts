import type { Db } from '../src/db.ts';
import { now } from '../src/clock.ts';

export type NominatimAddress = Record<string, string>;

export function reverseAnswer(address: NominatimAddress): unknown {
  return { lat: '48.884', lon: '2.322', display_name: Object.values(address).join(', '), address };
}

export function searchAnswer(places: { lat: string; lon: string; address: NominatimAddress }[]): unknown {
  return places.map((place) => ({ ...place, display_name: Object.values(place.address).join(', ') }));
}

export async function cacheGeocode(db: Db, kind: 'reverse' | 'search', query: string, response: unknown, fetchedAt = now()): Promise<void> {
  await db.query('INSERT INTO geocode_cache (kind, query, response, fetched_at) VALUES ($1, $2, $3, $4)', [kind, query, JSON.stringify(response), fetchedAt]);
}
