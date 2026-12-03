import { useState } from 'react';
import { validateProfilePatch } from '@matcha/shared/validation.ts';
import { useMe, useUpdateMe } from '../me.ts';
import { OnboardingScreen, type OnboardingStep } from '../screens/OnboardingScreen.tsx';
import type { AboutValues } from '../screens/profileFields.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';
import { Loading, TextSkeleton } from '../ui/Skeleton.tsx';
import type { FieldErrors } from '../ui/types.ts';
import { GENERIC_ERROR, waitText } from './errors.ts';

export function OnboardingPage() {
  const me = useMe();
  const updateMe = useUpdateMe();
  const [step, setStep] = useState<OnboardingStep>(1);
  const [aboutErrors, setAboutErrors] = useState<FieldErrors<keyof AboutValues>>({});
  const [formError, setFormError] = useState<string>();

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
      if (update.error.code === 'rate_limited') setFormError(waitText(update.retryAfter));
      else if (update.error.fields) setAboutErrors(update.error.fields);
      else setFormError(update.error.message);
    } catch {
      setFormError(GENERIC_ERROR);
    }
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
  return (
    <OnboardingScreen
      step={step}
      me={me.data}
      onBack={goBack}
      onSaveAbout={(values) => void saveAbout(values)}
      onSaveTags={() => {}}
      onContinueFromPhotos={() => {}}
      tagSuggestions={[]}
      onTagQueryChange={() => {}}
      photos={{ onUpload: () => {}, onDelete: () => {}, onChooseProfilePicture: () => {} }}
      location={{ onUseDevice: () => {}, onSearch: () => {}, onPick: () => {} }}
      saving={updateMe.isPending}
      aboutErrors={aboutErrors}
      formError={formError}
    />
  );
}
