import { ArrowDownWideNarrow, ArrowUpNarrowWide, Map as MapIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '../ui/Button.tsx';
import { IconButton } from '../ui/IconButton.tsx';
import { Select } from '../ui/Select.tsx';
import { RangeSlider, Slider } from '../ui/Slider.tsx';
import type { Criteria, FieldErrors, Sort, SortKey, SortOrder } from '../ui/types.ts';
import { TagField } from './profileFields.tsx';

export const DEFAULT_CRITERIA: Criteria = {
  ageMin: 18,
  ageMax: 99,
  distanceMax: null,
  popularityMin: 0,
  popularityMax: 100,
  tagsMin: 0,
  tags: [],
};

const NO_LIMIT = 501;

export function activeCriteriaCount(criteria: Criteria): number {
  return [
    criteria.ageMin !== DEFAULT_CRITERIA.ageMin || criteria.ageMax !== DEFAULT_CRITERIA.ageMax,
    criteria.distanceMax !== null,
    criteria.popularityMin !== DEFAULT_CRITERIA.popularityMin || criteria.popularityMax !== DEFAULT_CRITERIA.popularityMax,
    criteria.tagsMin > 0,
    criteria.tags.length > 0,
  ].filter(Boolean).length;
}

export function criteriaKey(criteria: Criteria): string {
  return JSON.stringify(criteria);
}

function age(value: number): string {
  return value === 99 ? '99+' : String(value);
}

function distance(value: number): string {
  return value === NO_LIMIT ? 'No limit' : `${value} km`;
}

const TAGS_MIN_OPTIONS = [0, 1, 2, 3, 4, 5].map((count) => ({
  value: String(count),
  label: count === 0 ? 'Any' : `At least ${count}`,
}));

export type CriteriaFormProps = {
  criteria: Criteria;
  onApply: (criteria: Criteria) => void;
  onReset: () => void;
  tagSuggestions: string[];
  onTagQueryChange: (query: string) => void;
  errors?: FieldErrors<keyof Criteria>;
  applying?: boolean;
  withDistance?: boolean;
};

export function CriteriaForm({
  criteria,
  onApply,
  onReset,
  tagSuggestions,
  onTagQueryChange,
  errors = {},
  applying = false,
  withDistance = true,
}: CriteriaFormProps) {
  const [values, setValues] = useState(criteria);

  function submit(event: FormEvent) {
    event.preventDefault();
    onApply(values);
  }

  return (
    <form noValidate onSubmit={submit} aria-label="Criteria" className="flex flex-col gap-md">
      <RangeSlider
        label="Age"
        min={18}
        max={99}
        value={[values.ageMin, values.ageMax]}
        onChange={([ageMin, ageMax]) => setValues({ ...values, ageMin, ageMax })}
        thumbLabels={['Minimum age', 'Maximum age']}
        format={age}
      />
      {withDistance && (
        <Slider
          label="Maximum distance"
          min={1}
          max={NO_LIMIT}
          value={values.distanceMax ?? NO_LIMIT}
          onChange={(value) => setValues({ ...values, distanceMax: value === NO_LIMIT ? null : value })}
          format={distance}
        />
      )}
      <RangeSlider
        label="Popularity Score"
        min={0}
        max={100}
        value={[values.popularityMin, values.popularityMax]}
        onChange={([popularityMin, popularityMax]) => setValues({ ...values, popularityMin, popularityMax })}
        thumbLabels={['Minimum Popularity Score', 'Maximum Popularity Score']}
      />
      <Select
        label="Common Tags"
        value={String(values.tagsMin)}
        onChange={(value) => setValues({ ...values, tagsMin: Number(value) })}
        options={TAGS_MIN_OPTIONS}
        error={errors.tagsMin}
      />
      <TagField
        label="Interest Tags"
        hint="Profiles must have all of them."
        value={values.tags}
        onChange={(tags) => setValues({ ...values, tags })}
        suggestions={tagSuggestions}
        onQueryChange={onTagQueryChange}
        allowNew={false}
        error={errors.tags}
      />
      <div className="flex flex-wrap justify-end gap-xs">
        <Button
          variant="ghost"
          onClick={() => {
            setValues(DEFAULT_CRITERIA);
            onReset();
          }}
        >
          Reset
        </Button>
        <Button type="submit" loading={applying}>
          Apply
        </Button>
      </div>
    </form>
  );
}

const SORT_OPTIONS = [
  { value: 'suggested', label: 'Suggested' },
  { value: 'age', label: 'Age' },
  { value: 'distance', label: 'Distance' },
  { value: 'popularity', label: 'Popularity Score' },
  { value: 'tags', label: 'Common Tags' },
];

const DEFAULT_ORDER: Record<SortKey, SortOrder> = { age: 'asc', distance: 'asc', popularity: 'desc', tags: 'desc' };

export function SortControl({ sort, onChange }: { sort: Sort; onChange: (sort: Sort) => void }) {
  const ascending = sort?.order === 'asc';
  return (
    <div className="flex items-end gap-2xs">
      <Select
        label="Sort by"
        value={sort?.key ?? 'suggested'}
        onChange={(value) => onChange(value === 'suggested' ? null : { key: value as SortKey, order: DEFAULT_ORDER[value as SortKey] })}
        options={SORT_OPTIONS}
      />
      {sort && (
        <IconButton
          icon={ascending ? ArrowUpNarrowWide : ArrowDownWideNarrow}
          label={ascending ? 'Ascending order, switch to descending' : 'Descending order, switch to ascending'}
          variant="secondary"
          onClick={() => onChange({ ...sort, order: ascending ? 'desc' : 'asc' })}
        />
      )}
    </div>
  );
}

export function MapButton({ search }: { search: string }) {
  return (
    <ButtonLink to={`/map${search}`} variant="secondary" icon={MapIcon} className="md:hidden">
      Map
    </ButtonLink>
  );
}
