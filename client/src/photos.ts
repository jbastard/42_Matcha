import { useState } from 'react';
import { ApiProtocolError } from './api.ts';
import { failureText, useChooseProfilePicture, useDeletePhoto, useUploadPhoto, type ProfileUpdate } from './me.ts';
import { GENERIC_ERROR } from './pages/errors.ts';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_TOO_LARGE = 'Choose a photo of 10 MB or less.';

export function usePhotoSection() {
  const uploadPhoto = useUploadPhoto();
  const deletePhoto = useDeletePhoto();
  const chooseProfilePicture = useChooseProfilePicture();
  const [error, setError] = useState<string>();

  async function upload(photo: File) {
    setError(undefined);
    if (photo.size > MAX_PHOTO_BYTES) {
      setError(PHOTO_TOO_LARGE);
      return;
    }
    try {
      const update = await uploadPhoto.mutateAsync(photo);
      if (!update.ok) setError(failureText(update));
    } catch (caught) {
      setError(caught instanceof ApiProtocolError && caught.status === 413 ? PHOTO_TOO_LARGE : GENERIC_ERROR);
    }
  }

  async function change(pending: Promise<ProfileUpdate>) {
    setError(undefined);
    try {
      const update = await pending;
      if (!update.ok) setError(failureText(update));
    } catch {
      setError(GENERIC_ERROR);
    }
  }

  return {
    onUpload: (photo: File) => void upload(photo),
    onDelete: (id: string) => void change(deletePhoto.mutateAsync(id)),
    onChooseProfilePicture: (id: string) => void change(chooseProfilePicture.mutateAsync(id)),
    uploading: uploadPhoto.isPending,
    error,
  };
}
