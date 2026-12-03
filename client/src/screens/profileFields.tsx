import { LocateFixed, MapPin, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '../ui/Button.tsx';
import { DateField } from '../ui/DateField.tsx';
import { GenderSetPicker } from '../ui/GenderSetPicker.tsx';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { RadioGroup } from '../ui/RadioGroup.tsx';
import { TagInput } from '../ui/TagInput.tsx';
import { TextArea } from '../ui/TextArea.tsx';
import { TextField } from '../ui/TextField.tsx';
import type { FieldErrors, Gender, LocationCandidate, LocationData, MeData } from '../ui/types.ts';

export const MAX_BIOGRAPHY_LENGTH = 500;
export const MAX_TAGS = 10;

export type AboutValues = { birthDate: string; gender: Gender | null; interestedIn: Gender[]; biography: string };

export function aboutOf(me: MeData): AboutValues {
  return {
    birthDate: me.profile.birthDate ?? '',
    gender: me.profile.gender,
    interestedIn: me.profile.interestedIn,
    biography: me.profile.biography ?? '',
  };
}

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'man', label: 'Man' },
  { value: 'woman', label: 'Woman' },
];

type AboutFieldsProps = {
  values: AboutValues;
  onChange: (values: AboutValues) => void;
  errors?: FieldErrors<keyof AboutValues>;
};

export function AboutFields({ values, onChange, errors = {} }: AboutFieldsProps) {
  return (
    <div className="flex flex-col gap-sm">
      <DateField
        label="Birth Date"
        hint="Only your age is shown. You must be 18 or older."
        value={values.birthDate}
        onChange={(birthDate) => onChange({ ...values, birthDate })}
        error={errors.birthDate}
      />
      <RadioGroup
        legend="Gender"
        name="gender"
        value={values.gender}
        onChange={(gender) => onChange({ ...values, gender })}
        options={GENDERS}
        error={errors.gender}
      />
      <GenderSetPicker
        value={values.interestedIn}
        onChange={(interestedIn) => onChange({ ...values, interestedIn })}
        error={errors.interestedIn}
      />
      <TextArea
        label="Biography"
        hint="A few lines about you: what you do, what you love, what makes you laugh."
        maxLength={MAX_BIOGRAPHY_LENGTH}
        value={values.biography}
        onChange={(biography) => onChange({ ...values, biography })}
        error={errors.biography}
      />
    </div>
  );
}

type TagFieldProps = {
  value: string[];
  onChange: (value: string[]) => void;
  suggestions: string[];
  onQueryChange: (query: string) => void;
  error?: string;
  allowNew?: boolean;
  label?: string;
  hint?: string;
  initialQuery?: string;
};

export function TagField({
  value,
  onChange,
  suggestions,
  onQueryChange,
  error,
  allowNew = true,
  label = 'Interest Tags',
  hint = 'Up to 10. People who share them show up first.',
  initialQuery = '',
}: TagFieldProps) {
  const [query, setQuery] = useState(initialQuery);
  return (
    <TagInput
      label={label}
      hint={hint}
      value={value}
      onChange={onChange}
      query={query}
      onQueryChange={(next) => {
        setQuery(next);
        onQueryChange(next);
      }}
      suggestions={suggestions}
      max={MAX_TAGS}
      error={error}
      allowNew={allowNew}
    />
  );
}

export type LocationProps = {
  location: LocationData | null;
  onUseDevice: () => void;
  locating?: boolean;
  deviceRefused?: boolean;
  onSearch: (query: string) => void;
  searching?: boolean;
  candidates?: LocationCandidate[] | null;
  onPick: (candidate: LocationCandidate) => void;
  saving?: boolean;
  error?: string;
  initialQuery?: string;
};

export function LocationSection({
  location,
  onUseDevice,
  locating = false,
  deviceRefused = false,
  onSearch,
  searching = false,
  candidates,
  onPick,
  saving = false,
  error,
  initialQuery = '',
}: LocationProps) {
  const [manualChosen, setManual] = useState(false);
  const manual = manualChosen || deviceRefused || candidates != null;
  const [query, setQuery] = useState(initialQuery);

  function search(event: FormEvent) {
    event.preventDefault();
    onSearch(query);
  }

  return (
    <div className="flex flex-col gap-sm">
      {location ? (
        <p className="flex items-center gap-2xs">
          <MapPin aria-hidden="true" className="size-icon shrink-0 text-primary" />
          <span>
            <span className="font-label">{location.label}</span>
            <span className="text-text-muted">{location.source === 'gps' ? ', from your device' : ', entered by hand'}</span>
          </span>
        </p>
      ) : (
        <p className="text-text-muted">
          We place you at neighbourhood level to suggest people near you. Others only see your neighbourhood and a
          distance, nothing more precise.
        </p>
      )}
      {deviceRefused && (
        <InlineAlert tone="warning" title="Location access is off">
          No problem: enter your city or neighbourhood instead. You need a Location to see Suggestions.
        </InlineAlert>
      )}
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <div className="flex flex-wrap gap-xs">
        <Button variant={location ? 'secondary' : 'primary'} icon={LocateFixed} loading={locating} onClick={onUseDevice}>
          Use my current location
        </Button>
        {!manual && (
          <Button variant="ghost" onClick={() => setManual(true)}>
            Enter it myself
          </Button>
        )}
      </div>
      {manual && (
        <form noValidate onSubmit={search} role="search" aria-label="Location" className="flex flex-col gap-sm">
          <div className="flex flex-col gap-xs md:flex-row md:items-end">
            <div className="grow">
              <TextField label="City or neighbourhood" value={query} onChange={setQuery} autoComplete="address-level2" />
            </div>
            <Button type="submit" variant="secondary" icon={Search} loading={searching}>
              Search
            </Button>
          </div>
          {candidates && candidates.length === 0 && (
            <p className="text-text-muted">No place found with that name. Try a nearby city.</p>
          )}
          {candidates && candidates.length > 0 && (
            <ul aria-label="Places found" className="flex flex-col gap-3xs">
              {candidates.map((candidate) => (
                <li key={candidate.label}>
                  <Button variant="neutral" icon={MapPin} disabled={saving} onClick={() => onPick(candidate)} className="w-full justify-start">
                    {candidate.label}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </form>
      )}
    </div>
  );
}
