import { useQuery } from '@tanstack/react-query';
import type { ProfileDetail } from '@matcha/shared/api/profiles.ts';
import { api, ApiProtocolError } from './api.ts';
import type { ProfileDetailData } from './ui/types.ts';

export type ProfileLookup = { status: 'shown'; profile: ProfileDetailData } | { status: 'unavailable' };

function toProfileDetailData({ relation, ...profile }: ProfileDetail): ProfileDetailData {
  const { conversationId, ...status } = relation;
  return { ...profile, relation: status, conversationId };
}

async function lookUpProfile(id: string): Promise<ProfileLookup> {
  try {
    const result = await api('GET /api/profiles/:id', { id });
    return result.ok ? { status: 'shown', profile: toProfileDetailData(result.profile) } : { status: 'unavailable' };
  } catch (error) {
    if (error instanceof ApiProtocolError && error.status === 404) return { status: 'unavailable' };
    throw error;
  }
}

export function useProfile(id: string) {
  return useQuery({ queryKey: ['profiles', id], queryFn: () => lookUpProfile(id) });
}
