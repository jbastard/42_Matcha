import { useState } from 'react';
import { AMARA, KARIM, LEA, LEA_PHOTOS, MY_PHOTOS, NOOR, PHOTOS, PROFILES, TOM, minutesAgo } from '../../fixtures/people.ts';
import { ProfilePicture } from '../../ui/ProfilePicture.tsx';
import { PhotoCarousel } from '../../ui/PhotoCarousel.tsx';
import { PhotoManager } from '../../ui/PhotoManager.tsx';
import { PopularityScore } from '../../ui/PopularityScore.tsx';
import { PresenceIndicator } from '../../ui/PresenceIndicator.tsx';
import { ProfileCard } from '../../ui/ProfileCard.tsx';
import { TagChip } from '../../ui/TagChip.tsx';
import type { Photo } from '../../ui/types.ts';
import { ShowcasePage, Specimen, useShowcaseState } from '../ShowcasePage.tsx';

export function ProfilePicturePage() {
  return (
    <ShowcasePage slug="profile-picture">
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Specimen key={size} title={`Size ${size}`} className="items-center">
          <ProfilePicture name={LEA.firstName} src={LEA.profilePictureUrl} size={size} />
          <ProfilePicture name={KARIM.firstName} src={KARIM.profilePictureUrl} size={size} online />
          <ProfilePicture name="Tom Leroy" src={null} size={size} />
          <ProfilePicture name="Tom Leroy" src={null} size={size} online />
        </Specimen>
      ))}
    </ShowcasePage>
  );
}

export function ProfileCardPage() {
  return (
    <ShowcasePage slug="profile-card">
      <Specimen title="Grid of Suggestions" layout="cards">
        {PROFILES.map((profile) => (
          <ProfileCard key={profile.id} profile={profile} to={`/profiles/${profile.id}`} />
        ))}
      </Specimen>
    </ShowcasePage>
  );
}

export function PhotoCarouselPage() {
  return (
    <ShowcasePage slug="photo-carousel">
      <Specimen title="Several photos" layout="halves">
        <PhotoCarousel name={LEA.firstName} photos={LEA_PHOTOS} />
        <PhotoCarousel name={AMARA.firstName} photos={[{ id: 'a1', url: PHOTOS.amara, isProfilePicture: true }]} />
      </Specimen>
    </ShowcasePage>
  );
}

const ALL_PHOTOS: Photo[] = [
  ...MY_PHOTOS,
  { id: 'p4', url: PHOTOS.noor, isProfilePicture: false },
  { id: 'p5', url: PHOTOS.amara, isProfilePicture: false },
];

export function PhotoManagerPage() {
  const state = useShowcaseState('some');
  const initial = state === 'empty' ? [] : state === 'full' ? ALL_PHOTOS : MY_PHOTOS;
  const [photos, setPhotos] = useState(initial);
  return (
    <ShowcasePage slug="photo-manager">
      <Specimen title="Your photos" layout="column">
        <PhotoManager
          photos={photos}
          onUpload={() => {}}
          onDelete={(id) => setPhotos(photos.filter((photo) => photo.id !== id))}
          onChooseProfilePicture={(id) =>
            setPhotos(photos.map((photo) => ({ ...photo, isProfilePicture: photo.id === id })))
          }
          uploading={false}
          error={state === 'error' ? "That file isn't an image we can read. Try a JPEG, PNG or WebP." : undefined}
        />
      </Specimen>
    </ShowcasePage>
  );
}

export function PopularityScorePage() {
  return (
    <ShowcasePage slug="popularity-score">
      <Specimen title="Scores" layout="thirds">
        {[NOOR, LEA, TOM].map((profile) => (
          <PopularityScore key={profile.id} score={profile.popularityScore} />
        ))}
      </Specimen>
    </ShowcasePage>
  );
}

export function PresencePage() {
  return (
    <ShowcasePage slug="presence">
      <Specimen title="Online, Last Seen, never seen" layout="column">
        <PresenceIndicator presence={{ online: true, lastSeenAt: null }} />
        <PresenceIndicator presence={{ online: false, lastSeenAt: minutesAgo(95) }} />
        <PresenceIndicator presence={{ online: false, lastSeenAt: null }} />
      </Specimen>
    </ShowcasePage>
  );
}

export function TagChipPage() {
  const [tags, setTags] = useState(['vegan', 'sailing', 'jazz']);
  return (
    <ShowcasePage slug="tag-chip">
      <Specimen title="Common Tags highlighted">
        <TagChip name="sailing" common />
        <TagChip name="jazz" common />
        <TagChip name="photography" />
        <TagChip name="boardgames" />
      </Specimen>
      <Specimen title="Removable">
        {tags.map((tag) => (
          <TagChip key={tag} name={tag} onRemove={() => setTags(tags.filter((other) => other !== tag))} />
        ))}
      </Specimen>
    </ShowcasePage>
  );
}
