import { Settings } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, ButtonLink } from '../ui/Button.tsx';
import { FormErrorBanner } from '../ui/FormErrorBanner.tsx';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { PhotoManager } from '../ui/PhotoManager.tsx';
import { PopularityScore } from '../ui/PopularityScore.tsx';
import { ProfilePicture } from '../ui/ProfilePicture.tsx';
import type { FieldErrors, MeData } from '../ui/types.ts';
import { PageTitle } from './parts.tsx';
import { AboutFields, aboutOf, type AboutValues, LocationSection, type LocationProps, TagField } from './profileFields.tsx';

export type ProfileValues = AboutValues & { tags: string[] };

type MyProfileScreenProps = {
  me: MeData;
  onSave: (values: ProfileValues) => void;
  saving?: boolean;
  saved?: boolean;
  errors?: FieldErrors<keyof ProfileValues>;
  formError?: string;
  tagSuggestions: string[];
  onTagQueryChange: (query: string) => void;
  photos: {
    onUpload: (file: File) => void;
    onDelete: (id: string) => void;
    onChooseProfilePicture: (id: string) => void;
    uploading?: boolean;
    error?: string;
  };
  location: Omit<LocationProps, 'location'>;
};

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-sm rounded-card bg-surface p-md shadow-card">
      <h2 id={id} className="text-heading">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function MyProfileScreen({
  me,
  onSave,
  saving = false,
  saved = false,
  errors = {},
  formError,
  tagSuggestions,
  onTagQueryChange,
  photos,
  location,
}: MyProfileScreenProps) {
  const [about, setAbout] = useState(aboutOf(me));
  const [tags, setTags] = useState(me.profile.tags);
  const picture = me.profile.photos.find((photo) => photo.isProfilePicture);
  const name = `${me.firstName} ${me.lastName}`;

  function submit(event: FormEvent) {
    event.preventDefault();
    onSave({ ...about, tags });
  }

  return (
    <div className="flex flex-col gap-md">
      <PageTitle title="My profile">
        <ButtonLink to="/settings" variant="secondary" size="sm" icon={Settings}>
          Settings
        </ButtonLink>
      </PageTitle>
      <div className="grid gap-md md:grid-cols-3">
        <div className="flex flex-col gap-md">
          <div className="flex flex-col items-center gap-sm rounded-card bg-surface p-md text-center shadow-card">
            <ProfilePicture name={name} src={picture?.url ?? null} size="lg" />
            <div>
              <p className="text-subheading font-heading font-strong">{name}</p>
              <p className="text-small text-text-muted">@{me.username}</p>
            </div>
            <div className="w-full text-left">
              <PopularityScore score={me.profile.popularityScore} />
            </div>
          </div>
          <Section id="location-title" title="Location">
            <LocationSection location={me.profile.location} {...location} />
          </Section>
        </div>
        <div className="flex flex-col gap-md md:col-span-2">
          <div className="rounded-card bg-surface p-md shadow-card">
            <PhotoManager photos={me.profile.photos} headingLevel={2} {...photos} />
          </div>
          <form noValidate onSubmit={submit} aria-labelledby="about-title" className="flex flex-col gap-sm rounded-card bg-surface p-md shadow-card">
            <h2 id="about-title" className="text-heading">
              About you
            </h2>
            {formError && <FormErrorBanner message={formError} />}
            {saved && <InlineAlert tone="success">Your profile is saved.</InlineAlert>}
            <AboutFields values={about} onChange={setAbout} errors={errors} />
            <TagField value={tags} onChange={setTags} suggestions={tagSuggestions} onQueryChange={onTagQueryChange} error={errors.tags} />
            <div className="flex justify-end border-t border-border pt-sm">
              <Button type="submit" loading={saving}>
                Save changes
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
