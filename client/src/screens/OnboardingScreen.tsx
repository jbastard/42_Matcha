import clsx from 'clsx';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../ui/Button.tsx';
import { FormErrorBanner } from '../ui/FormErrorBanner.tsx';
import { PhotoManager } from '../ui/PhotoManager.tsx';
import type { FieldErrors, MeData } from '../ui/types.ts';
import { AboutFields, aboutOf, type AboutValues, LocationSection, type LocationProps, TagField } from './profileFields.tsx';

export type OnboardingStep = 1 | 2 | 3 | 4;

const STEPS: { title: string; intro: string }[] = [
  { title: 'About you', intro: 'The basics others see first, apart from your Birth Date: only your age shows.' },
  { title: 'Interest Tags', intro: 'What do you love? People who share your tags are suggested first.' },
  { title: 'Photos', intro: 'Add up to 5 photos and choose your Profile Picture. You need one to send a Crush.' },
  { title: 'Location', intro: 'Last step. Suggestions start with people close to you.' },
];

type OnboardingScreenProps = {
  step: OnboardingStep;
  me: MeData;
  onBack: () => void;
  onSaveAbout: (values: AboutValues) => void;
  onSaveTags: (tags: string[]) => void;
  onContinueFromPhotos: () => void;
  onFinish: () => void;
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
  saving?: boolean;
  aboutErrors?: FieldErrors<keyof AboutValues>;
  tagsError?: string;
  formError?: string;
};

function Progress({ step }: { step: OnboardingStep }) {
  return (
    <ol aria-label="Onboarding steps" className="grid grid-cols-4 gap-2xs">
      {STEPS.map(({ title }, index) => {
        const number = index + 1;
        return (
          <li
            key={title}
            aria-current={number === step ? 'step' : undefined}
            className={clsx(
              'flex flex-col gap-3xs border-t-4 pt-2xs text-small',
              number <= step ? 'border-primary text-text' : 'border-surface-muted text-text-muted',
            )}
          >
            <span className="sr-only">Step {number}: </span>
            <span className={clsx(number === step && 'font-label')}>{title}</span>
          </li>
        );
      })}
    </ol>
  );
}

function StepActions({ step, onBack, children }: { step: OnboardingStep; onBack: () => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-xs border-t border-border pt-sm">
      {step > 1 ? (
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
      ) : (
        <span />
      )}
      {children}
    </div>
  );
}

export function OnboardingScreen({
  step,
  me,
  onBack,
  onSaveAbout,
  onSaveTags,
  onContinueFromPhotos,
  onFinish,
  tagSuggestions,
  onTagQueryChange,
  photos,
  location,
  saving = false,
  aboutErrors,
  tagsError,
  formError,
}: OnboardingScreenProps) {
  const [about, setAbout] = useState(aboutOf(me));
  const [tags, setTags] = useState(me.profile.tags);
  const { title, intro } = STEPS[step - 1];
  const hasProfilePicture = me.profile.photos.some((photo) => photo.isProfilePicture);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (step === 1) onSaveAbout(about);
    if (step === 2) onSaveTags(tags);
    if (step === 3) onContinueFromPhotos();
  }

  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-md">
      <div className="flex flex-col gap-sm">
        <p className="text-small text-text-muted">
          Step {step} of {STEPS.length}
        </p>
        <h1 className="text-title">{title}</h1>
        <p className="text-text-muted">{intro}</p>
        <Progress step={step} />
      </div>
      {step === 4 ? (
        <div className="flex flex-col gap-md rounded-card bg-surface p-md shadow-card">
          {formError && <FormErrorBanner message={formError} />}
          <LocationSection location={me.profile.location} {...location} />
          <StepActions step={step} onBack={onBack}>
            <Button onClick={onFinish} disabled={me.profile.location === null}>
              Finish
            </Button>
          </StepActions>
        </div>
      ) : (
        <form noValidate onSubmit={submit} className="flex flex-col gap-md rounded-card bg-surface p-md shadow-card">
          {formError && <FormErrorBanner message={formError} />}
          {step === 1 && <AboutFields values={about} onChange={setAbout} errors={aboutErrors} />}
          {step === 2 && (
            <TagField value={tags} onChange={setTags} suggestions={tagSuggestions} onQueryChange={onTagQueryChange} error={tagsError} />
          )}
          {step === 3 && <PhotoManager photos={me.profile.photos} headingLevel={2} {...photos} />}
          <StepActions step={step} onBack={onBack}>
            <Button type="submit" loading={saving} disabled={(step === 2 && tags.length === 0) || (step === 3 && !hasProfilePicture)}>
              Continue
            </Button>
          </StepActions>
        </form>
      )}
    </div>
  );
}
