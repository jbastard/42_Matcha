import { setTimeout as sleep } from 'node:timers/promises';
import type { LocationCandidate } from '@matcha/shared/api/me.ts';
import { now } from './clock.ts';
import type { Config } from './config.ts';
import type { Queries } from './db.ts';
import type { Logger } from './logger.ts';

const CACHE_TTL_MS = 30 * 24 * 3_600_000;
const REVERSE_ZOOM = '14';
const MAX_CANDIDATES = 5;
const NEIGHBOURHOOD_KEYS = ['suburb', 'neighbourhood', 'quarter', 'city_district'];
const CITY_KEYS = ['city', 'town', 'village', 'municipality'];

export const GEOCODING_UNAVAILABLE_MESSAGE = 'Location search is unavailable, try again.';

type Kind = 'reverse' | 'search';

export type ReverseResult = { ok: true; label: string } | { ok: false; code: 'geocoding_unavailable' | 'location_unknown' };
export type SearchResult = { ok: true; candidates: LocationCandidate[] } | { ok: false; code: 'geocoding_unavailable' };

export type Geocoder = {
  reverse(lat: number, lng: number): Promise<ReverseResult>;
  search(q: string): Promise<SearchResult>;
};

type GeocoderDeps = {
  db: Queries;
  logger: Logger;
  nominatim: Config['nominatim'];
  version: string;
};

function field(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined;
}

function labelOf(address: unknown): string | null {
  const first = (keys: string[]) =>
    keys.map((key) => field(address, key)).find((value): value is string => typeof value === 'string' && value.trim() !== '') ?? null;
  const city = first(CITY_KEYS);
  if (city === null) return null;
  const neighbourhood = first(NEIGHBOURHOOD_KEYS);
  return neighbourhood === null ? city : `${neighbourhood}, ${city}`;
}

function rounded(value: number): string {
  return (Math.round(value * 1000) / 1000 + 0).toFixed(3);
}

export function createGeocoder({ db, logger, nominatim, version }: GeocoderDeps): Geocoder {
  const baseUrl = nominatim.url.replace(/\/$/, '');
  const userAgent = nominatim.email ? `Matcha/${version} (${nominatim.email})` : `Matcha/${version}`;
  const unavailable = { ok: false, code: 'geocoding_unavailable' } as const;
  let queue: Promise<unknown> = Promise.resolve();
  let lastFinished = -Infinity;

  function fetchNominatim(path: string, params: URLSearchParams): Promise<unknown> {
    const deadline = performance.now() + nominatim.timeoutMs;
    const turn = queue.then(async () => {
      const start = Math.max(performance.now(), lastFinished + nominatim.intervalMs);
      if (start >= deadline) {
        logger.info('Geocoding queue full', { path });
        return null;
      }
      await sleep(Math.ceil(start - performance.now()));
      try {
        return await send(path, params, deadline);
      } finally {
        lastFinished = performance.now();
      }
    });
    queue = turn;
    return turn;
  }

  async function send(path: string, params: URLSearchParams, deadline: number): Promise<unknown> {
    try {
      const response = await fetch(`${baseUrl}/${path}?${params}`, {
        headers: { 'User-Agent': userAgent, Accept: 'application/json' },
        signal: AbortSignal.timeout(Math.max(1, Math.ceil(deadline - performance.now()))),
      });
      if (!response.ok) {
        logger.info('Geocoding failed', { route: path, reason: `HTTP ${response.status}` });
        return null;
      }
      return await response.json();
    } catch (error) {
      logger.info('Geocoding failed', { route: path, reason: error instanceof Error ? error.message : String(error) });
      return null;
    }
  }

  async function lookup(kind: Kind, query: string, params: URLSearchParams): Promise<unknown> {
    const cached = await db.one<{ response: unknown }>(
      'SELECT response FROM geocode_cache WHERE kind = $1 AND query = $2 AND fetched_at > $3',
      [kind, query, new Date(now().getTime() - CACHE_TTL_MS)],
    );
    if (cached !== null) return cached.response;
    const response = await fetchNominatim(kind, params);
    if (response === null) return null;
    await db.query(
      `INSERT INTO geocode_cache (kind, query, response, fetched_at) VALUES ($1, $2, $3, $4)
       ON CONFLICT (kind, query) DO UPDATE SET response = EXCLUDED.response, fetched_at = EXCLUDED.fetched_at`,
      [kind, query, JSON.stringify(response), now()],
    );
    return response;
  }

  return {
    async reverse(lat, lng) {
      const [roundedLat, roundedLng] = [rounded(lat), rounded(lng)];
      const params = new URLSearchParams({ lat: roundedLat, lon: roundedLng, zoom: REVERSE_ZOOM, format: 'jsonv2', addressdetails: '1' });
      const response = await lookup('reverse', `${roundedLat},${roundedLng}`, params);
      if (response === null) return unavailable;
      const label = labelOf(field(response, 'address'));
      return label === null ? { ok: false, code: 'location_unknown' } : { ok: true, label };
    },

    async search(q) {
      const query = q.toLowerCase().replace(/\s+/g, ' ');
      const params = new URLSearchParams({ q: query, format: 'jsonv2', addressdetails: '1', limit: String(MAX_CANDIDATES), featureType: 'settlement' });
      const response = await lookup('search', query, params);
      if (response === null) return unavailable;
      const candidates = new Map<string, LocationCandidate>();
      for (const place of Array.isArray(response) ? response : []) {
        const label = labelOf(field(place, 'address'));
        const lat = Number.parseFloat(String(field(place, 'lat')));
        const lng = Number.parseFloat(String(field(place, 'lon')));
        if (label !== null && Number.isFinite(lat) && Number.isFinite(lng) && !candidates.has(label)) candidates.set(label, { label, lat, lng });
      }
      return { ok: true, candidates: [...candidates.values()].slice(0, MAX_CANDIDATES) };
    },
  };
}
