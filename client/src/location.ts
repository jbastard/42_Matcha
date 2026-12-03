import { useState } from 'react';
import type { LocationBody, LocationCandidate } from '@matcha/shared/api/me.ts';
import { validateLocationQuery } from '@matcha/shared/validation.ts';
import { request } from './api.ts';
import { useProfileMutation, type ProfileUpdate } from './me.ts';
import { GENERIC_ERROR, waitText } from './pages/errors.ts';
import type { LocationProps } from './screens/profileFields.tsx';

const POSITION_OPTIONS: PositionOptions = { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 };

function failureText(update: Extract<ProfileUpdate, { ok: false }>): string {
  return update.error.code === 'rate_limited' ? waitText(update.retryAfter) : update.error.message;
}

export function useLocationSection(): Omit<LocationProps, 'location'> {
  const saveLocation = useProfileMutation(async (body: LocationBody) => {
    const { payload, response } = await request('PUT /api/me/location', body);
    return { payload: payload.ok ? payload.me : payload, response };
  });
  const [locating, setLocating] = useState(false);
  const [deviceRefused, setDeviceRefused] = useState(false);
  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState<LocationCandidate[] | null>(null);
  const [error, setError] = useState<string>();

  async function save(body: LocationBody) {
    setError(undefined);
    try {
      const update = await saveLocation.mutateAsync(body);
      if (update.ok) setCandidates(null);
      else setError(failureText(update));
    } catch {
      setError(GENERIC_ERROR);
    }
  }

  function locateDevice() {
    setError(undefined);
    if (!('geolocation' in navigator)) {
      setDeviceRefused(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void save({ source: 'gps', lat: position.coords.latitude, lng: position.coords.longitude }).finally(() => setLocating(false));
      },
      () => {
        setLocating(false);
        setDeviceRefused(true);
      },
      POSITION_OPTIONS,
    );
  }

  async function search(query: string) {
    setError(undefined);
    const parsed = validateLocationQuery({ q: query });
    if (!parsed.ok) {
      setError(parsed.fields.q);
      return;
    }
    setSearching(true);
    try {
      const { payload, response } = await request('GET /api/locations/search', parsed.value);
      if (payload.ok) setCandidates(payload.candidates);
      else setError(failureText({ ok: false, error: payload.error, retryAfter: Number(response.headers.get('Retry-After')) }));
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setSearching(false);
    }
  }

  return {
    onUseDevice: locateDevice,
    locating,
    deviceRefused,
    onSearch: (query) => void search(query),
    searching,
    candidates,
    onPick: (candidate) => void save({ source: 'manual', lat: candidate.lat, lng: candidate.lng }),
    saving: saveLocation.isPending,
    error,
  };
}
