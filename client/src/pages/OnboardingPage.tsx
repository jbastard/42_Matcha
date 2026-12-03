import { useState } from 'react';
import { useNavigate } from 'react-router';
import { validateProfilePatch, validateTags } from '@matcha/shared/validation.ts';
import { useLocationSection } from '../location.ts';
import { failureText, useMe, useTagSuggestions, useUpdateMe, useUpdateTags, type ProfileUpdate } from '../me.ts';
import { usePhotoSection } from '../photos.ts';
import { OnboardingScreen, type OnboardingStep } from '../screens/OnboardingScreen.tsx';
import type { AboutValues } from '../screens/profileFields.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';
import { Loading, TextSkeleton } from '../ui/Skeleton.tsx';
import type { FieldErrors, MeData } from '../ui/types.ts';
import { GENERIC_ERROR } from './errors.ts';

function firstMissingStep({ profile }: MeData): OnboardingStep | null {
  if (profile.gender === null || profile.birthDate === null || profile.biography === null) return 1;
  if (profile.tags.length === 0) return 2;
  if (!profile.photos.some((photo) => photo.isProfilePicture)) return 3;
  if (profile.location === null) return 4;
  return null;
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const me = useMe();
  const updateMe = useUpdateMe();
  const updateTags = useUpdateTags();
  const photos = usePhotoSection();
  const location = useLocationSection();
  const [step, setStep] = useState<OnboardingStep>(1);
  const [aboutErrors, setAboutErrors] = useState<FieldErrors<keyof AboutValues>>({});
  const [tagsError, setTagsError] = useState<string>();
  const [tagQuery, setTagQuery] = useState('');
  const tagSuggestions = useTagSuggestions(tagQuery);
  const [formError, setFormError] = useState<string>();

  function showFailure(update: Extract<ProfileUpdate, { ok: false }>, showFields: (fields: Record<string, string>) => void) {
    if (update.error.code !== 'rate_limited' && update.error.fields) showFields(update.error.fields);
    else setFormError(failureText(update));
  }

  async function saveAbout(values: AboutValues) {
    const parsed = validateProfilePatch({ ...values, gender: values.gender ?? '' }, new Date());
    setFormError(undefined);
    if (!parsed.ok) {
      setAboutErrors(parsed.fields);
      return;
    }
    setAboutErrors({});
    try {
      const update = await updateMe.mutateAsync(parsed.value);
      if (update.ok) {
        setStep(2);
        return;
      }
      showFailure(update, setAboutErrors);
    } catch {
      setFormError(GENERIC_ERROR);
    }
  }

  async function saveTags(tags: string[]) {
    const parsed = validateTags({ tags });
    setFormError(undefined);
    if (!parsed.ok) {
      setTagsError(parsed.fields.tags);
      return;
    }
    setTagsError(undefined);
    try {
      const update = await updateTags.mutateAsync(parsed.value);
      if (update.ok) {
        setStep(3);
        return;
      }
      showFailure(update, (fields) => setTagsError(fields.tags));
    } catch {
      setFormError(GENERIC_ERROR);
    }
  }

  function finish(current: MeData) {
    const missing = firstMissingStep(current);
    if (missing === null) {
      void navigate('/discover');
      return;
    }
    setStep(missing);
    setFormError('Complete this step to finish your profile.');
  }

  function goBack() {
    setFormError(undefined);
    setStep((current) => (current > 1 ? ((current - 1) as OnboardingStep) : current));
  }

  if (me.isError) return <ErrorState message="We could not load your profile." onRetry={() => void me.refetch()} retrying={me.isFetching} />;
  if (me.data === undefined) {
    return (
      <Loading label="Loading your profile" className="mx-auto flex w-full max-w-prose flex-col gap-md">
        <TextSkeleton lines={6} />
      </Loading>
    );
  }
  const current = me.data;
  return (
    <OnboardingScreen
      step={step}
      me={current}
      onBack={goBack}
      onSaveAbout={(values) => void saveAbout(values)}
      onSaveTags={(tags) => void saveTags(tags)}
      onContinueFromPhotos={() => {
        setFormError(undefined);
        setStep(4);
      }}
      onFinish={() => finish(current)}
      tagSuggestions={tagSuggestions}
      onTagQueryChange={setTagQuery}
      photos={photos}
      location={location}
      saving={updateMe.isPending || updateTags.isPending}
      aboutErrors={aboutErrors}
      tagsError={tagsError}
      formError={formError}
    />
  );
}
