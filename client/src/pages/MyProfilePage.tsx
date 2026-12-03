import { useState } from 'react';
import { validateProfilePatch, validateTags } from '@matcha/shared/validation.ts';
import { useLocationSection } from '../location.ts';
import { failureText, useMe, useTagSuggestions, useUpdateMe, useUpdateTags, type ProfileUpdate } from '../me.ts';
import { usePhotoSection } from '../photos.ts';
import { MyProfileScreen, type ProfileValues } from '../screens/MyProfileScreen.tsx';
import { PageTitle } from '../screens/parts.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';
import { Loading, TextSkeleton } from '../ui/Skeleton.tsx';
import type { FieldErrors } from '../ui/types.ts';
import { GENERIC_ERROR } from './errors.ts';

type SaveState = { saved: boolean; errors: FieldErrors<keyof ProfileValues>; formError?: string; attempt: number };

export function MyProfilePage() {
  const me = useMe();
  const updateMe = useUpdateMe();
  const updateTags = useUpdateTags();
  const photos = usePhotoSection();
  const location = useLocationSection();
  const [tagQuery, setTagQuery] = useState('');
  const tagSuggestions = useTagSuggestions(tagQuery);
  const [save, setSave] = useState<SaveState>({ saved: false, errors: {}, attempt: 0 });

  function fail(update: Extract<ProfileUpdate, { ok: false }>) {
    const fields = update.error.code === 'rate_limited' ? undefined : update.error.fields;
    setSave((state) => ({ ...state, saved: false, errors: fields ?? {}, formError: fields ? undefined : failureText(update) }));
  }

  async function saveProfile({ tags, ...about }: ProfileValues) {
    const profile = validateProfilePatch({ ...about, gender: about.gender ?? '' }, new Date());
    const tagList = validateTags({ tags });
    if (!profile.ok || !tagList.ok) {
      const errors = { ...(profile.ok ? {} : profile.fields), ...(tagList.ok ? {} : tagList.fields) };
      setSave((state) => ({ ...state, saved: false, errors, formError: undefined }));
      return;
    }
    setSave((state) => ({ ...state, saved: false, errors: {}, formError: undefined }));
    try {
      const updatedProfile = await updateMe.mutateAsync(profile.value);
      if (!updatedProfile.ok) {
        fail(updatedProfile);
        return;
      }
      const updatedTags = await updateTags.mutateAsync(tagList.value);
      if (!updatedTags.ok) {
        fail(updatedTags);
        return;
      }
      setSave((state) => ({ saved: true, errors: {}, attempt: state.attempt + 1 }));
    } catch {
      setSave((state) => ({ ...state, saved: false, formError: GENERIC_ERROR }));
    }
  }

  if (me.isError) return <ErrorState message="We could not load your profile." onRetry={() => void me.refetch()} retrying={me.isFetching} />;
  if (me.data === undefined) {
    return (
      <Loading label="Loading your profile" className="flex flex-col gap-md">
        <PageTitle title="My profile" />
        <TextSkeleton lines={6} />
      </Loading>
    );
  }
  return (
    <MyProfileScreen
      key={save.attempt}
      me={me.data}
      onSave={(values) => void saveProfile(values)}
      saving={updateMe.isPending || updateTags.isPending}
      saved={save.saved}
      errors={save.errors}
      formError={save.formError}
      tagSuggestions={tagSuggestions}
      onTagQueryChange={setTagQuery}
      photos={photos}
      location={location}
    />
  );
}
