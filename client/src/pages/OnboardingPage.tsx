import { useState } from 'react';
import { validateProfilePatch, validateTags } from '@matcha/shared/validation.ts';
import { ApiProtocolError } from '../api.ts';
import { useLocationSection } from '../location.ts';
import {
  useChooseProfilePicture,
  useDeletePhoto,
  useMe,
  useTagSuggestions,
  useUpdateMe,
  useUpdateTags,
  useUploadPhoto,
  type ProfileUpdate,
} from '../me.ts';
import { OnboardingScreen, type OnboardingStep } from '../screens/OnboardingScreen.tsx';
import type { AboutValues } from '../screens/profileFields.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';
import { Loading, TextSkeleton } from '../ui/Skeleton.tsx';
import type { FieldErrors } from '../ui/types.ts';
import { GENERIC_ERROR, waitText } from './errors.ts';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_TOO_LARGE = 'Choose a photo of 10 MB or less.';

export function OnboardingPage() {
  const me = useMe();
  const updateMe = useUpdateMe();
  const updateTags = useUpdateTags();
  const uploadPhoto = useUploadPhoto();
  const deletePhoto = useDeletePhoto();
  const chooseProfilePicture = useChooseProfilePicture();
  const location = useLocationSection();
  const [photoError, setPhotoError] = useState<string>();
  const [step, setStep] = useState<OnboardingStep>(1);
  const [aboutErrors, setAboutErrors] = useState<FieldErrors<keyof AboutValues>>({});
  const [tagsError, setTagsError] = useState<string>();
  const [tagQuery, setTagQuery] = useState('');
  const tagSuggestions = useTagSuggestions(tagQuery);
  const [formError, setFormError] = useState<string>();

  function showFailure(update: Extract<ProfileUpdate, { ok: false }>, showFields: (fields: Record<string, string>) => void) {
    if (update.error.code === 'rate_limited') setFormError(waitText(update.retryAfter));
    else if (update.error.fields) showFields(update.error.fields);
    else setFormError(update.error.message);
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

  async function upload(photo: File) {
    setPhotoError(undefined);
    if (photo.size > MAX_PHOTO_BYTES) {
      setPhotoError(PHOTO_TOO_LARGE);
      return;
    }
    try {
      const update = await uploadPhoto.mutateAsync(photo);
      if (update.ok) return;
      setPhotoError(update.error.code === 'rate_limited' ? waitText(update.retryAfter) : update.error.message);
    } catch (error) {
      setPhotoError(error instanceof ApiProtocolError && error.status === 413 ? PHOTO_TOO_LARGE : GENERIC_ERROR);
    }
  }

  async function changePhotos(change: Promise<ProfileUpdate>) {
    setPhotoError(undefined);
    try {
      const update = await change;
      if (update.ok) return;
      setPhotoError(update.error.code === 'rate_limited' ? waitText(update.retryAfter) : update.error.message);
    } catch {
      setPhotoError(GENERIC_ERROR);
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
      onSaveTags={(tags) => void saveTags(tags)}
      onContinueFromPhotos={() => setStep(4)}
      tagSuggestions={tagSuggestions}
      onTagQueryChange={setTagQuery}
      photos={{
        onUpload: (photo) => void upload(photo),
        onDelete: (id) => void changePhotos(deletePhoto.mutateAsync(id)),
        onChooseProfilePicture: (id) => void changePhotos(chooseProfilePicture.mutateAsync(id)),
        uploading: uploadPhoto.isPending,
        error: photoError,
      }}
      location={location}
      saving={updateMe.isPending || updateTags.isPending}
      aboutErrors={aboutErrors}
      tagsError={tagsError}
      formError={formError}
    />
  );
}
