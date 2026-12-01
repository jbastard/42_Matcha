import { useState } from 'react';
import { TAGS } from '../../fixtures/people.ts';
import { Checkbox } from '../../ui/Checkbox.tsx';
import { DateField } from '../../ui/DateField.tsx';
import { FormErrorBanner } from '../../ui/FormErrorBanner.tsx';
import { GenderSetPicker, interestedInLabel } from '../../ui/GenderSetPicker.tsx';
import { PasswordField } from '../../ui/PasswordField.tsx';
import { RadioGroup } from '../../ui/RadioGroup.tsx';
import { Select } from '../../ui/Select.tsx';
import { RangeSlider, Slider } from '../../ui/Slider.tsx';
import { Switch } from '../../ui/Switch.tsx';
import { TagInput } from '../../ui/TagInput.tsx';
import { TextArea } from '../../ui/TextArea.tsx';
import { TextField } from '../../ui/TextField.tsx';
import type { Gender } from '../../ui/types.ts';
import { ShowcasePage, Specimen, useShowcaseState } from '../ShowcasePage.tsx';

function TextFieldExample(props: { label: string; initial: string; hint?: string; error?: string; disabled?: boolean }) {
  const [value, setValue] = useState(props.initial);
  return <TextField {...props} value={value} onChange={setValue} />;
}

export function TextFieldPage() {
  return (
    <ShowcasePage slug="text-field">
      <Specimen title="States" layout="column">
        <TextFieldExample label="Username" initial="" hint="Letters, numbers, dots and underscores." />
        <TextFieldExample label="First name" initial="Lea" />
        <TextFieldExample label="Email" initial="lea@example" error="Enter a valid email address." />
        <TextFieldExample label="Username" initial="lea.martin" disabled hint="Your username can't be changed." />
      </Specimen>
    </ShowcasePage>
  );
}

function TextAreaExample({ initial, error }: { initial: string; error?: string }) {
  const [value, setValue] = useState(initial);
  return <TextArea label="Biography" value={value} onChange={setValue} maxLength={500} error={error} hint="A few lines about you." />;
}

export function TextAreaPage() {
  return (
    <ShowcasePage slug="text-area">
      <Specimen title="With a counter" layout="column">
        <TextAreaExample initial="Sailor in summer, jazz in winter. Looking for someone to share long walks on the pebble beach." />
        <TextAreaExample initial="" error="Tell us a little about yourself." />
      </Specimen>
    </ShowcasePage>
  );
}

function PasswordExample({ error }: { error?: string }) {
  const [value, setValue] = useState('correct horse');
  return (
    <PasswordField
      label="Password"
      autoComplete="new-password"
      value={value}
      onChange={setValue}
      hint="At least 8 characters, not a common password."
      error={error}
    />
  );
}

export function PasswordFieldPage() {
  return (
    <ShowcasePage slug="password-field">
      <Specimen title="Show and hide" layout="column">
        <PasswordExample />
        <PasswordExample error="This password is too common. Pick another one." />
      </Specimen>
    </ShowcasePage>
  );
}

export function DateFieldPage() {
  const [value, setValue] = useState('1998-04-12');
  const [empty, setEmpty] = useState('');
  return (
    <ShowcasePage slug="date-field">
      <Specimen title="Birth Date" layout="column">
        <DateField label="Birth date" value={value} onChange={setValue} hint="Never shown to others, only your age." />
        <DateField label="Birth date" value={empty} onChange={setEmpty} error="You must be 18 or older." />
      </Specimen>
    </ShowcasePage>
  );
}

const SORTS = [
  { value: 'ranking', label: 'Best suggestions' },
  { value: 'age', label: 'Age' },
  { value: 'distance', label: 'Distance' },
  { value: 'popularity', label: 'Popularity Score' },
  { value: 'tags', label: 'Common Tags' },
];

export function SelectPage() {
  const [value, setValue] = useState('distance');
  return (
    <ShowcasePage slug="select">
      <Specimen title="Sort" layout="column">
        <Select label="Sort by" value={value} onChange={setValue} options={SORTS} />
        <Select label="Sort by" value="age" onChange={setValue} options={SORTS} disabled />
      </Specimen>
    </ShowcasePage>
  );
}

export function CheckboxPage() {
  const [a, setA] = useState(true);
  const [b, setB] = useState(false);
  return (
    <ShowcasePage slug="checkbox">
      <Specimen title="States" layout="column">
        <Checkbox label="Show me on the map" checked={a} onChange={setA} />
        <Checkbox label="Email me about new crushes" checked={b} onChange={setB} />
        <Checkbox label="Disabled" checked={false} onChange={setB} disabled />
      </Specimen>
    </ShowcasePage>
  );
}

export function SwitchPage() {
  const [a, setA] = useState(true);
  const [b, setB] = useState(false);
  return (
    <ShowcasePage slug="switch">
      <Specimen title="States" layout="column">
        <Switch label="Use my current location" hint="Updated each time you open Matcha." checked={a} onChange={setA} />
        <Switch label="Sound for new messages" checked={b} onChange={setB} />
        <Switch label="Disabled" checked={false} onChange={setB} disabled />
      </Specimen>
    </ShowcasePage>
  );
}

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'man', label: 'Man' },
  { value: 'woman', label: 'Woman' },
];

export function RadioGroupPage() {
  const [value, setValue] = useState<Gender | null>('woman');
  const [empty, setEmpty] = useState<Gender | null>(null);
  return (
    <ShowcasePage slug="radio-group">
      <Specimen title="Gender" layout="column">
        <RadioGroup legend="Gender" name="gender" value={value} onChange={setValue} options={GENDERS} />
        <RadioGroup legend="Gender" name="gender-error" value={empty} onChange={setEmpty} options={GENDERS} error="Choose your gender." />
        <RadioGroup legend="Gender" name="gender-disabled" value="man" onChange={setValue} options={GENDERS} disabled />
      </Specimen>
    </ShowcasePage>
  );
}

export function GenderSetPickerPage() {
  const [value, setValue] = useState<Gender[]>(['man', 'woman']);
  return (
    <ShowcasePage slug="gender-set-picker">
      <Specimen title="Interested in" layout="column">
        <GenderSetPicker value={value} onChange={setValue} />
        <p className="text-small text-text-muted">Read back as: {interestedInLabel(value)}</p>
      </Specimen>
    </ShowcasePage>
  );
}

export function TagInputPage() {
  const state = useShowcaseState('empty');
  const [value, setValue] = useState<string[]>(state === 'full' ? TAGS.slice(0, 5) : state === 'suggestions' ? ['vegan', 'jazz'] : []);
  const [query, setQuery] = useState(state === 'suggestions' ? 'c' : '');
  const suggestions = query === '' ? [] : TAGS.filter((tag) => tag.includes(query.toLowerCase())).slice(0, 10);
  return (
    <ShowcasePage slug="tag-input">
      <Specimen title="Interest Tags" layout="column">
        <TagInput
            label="Interest Tags"
            value={value}
            onChange={setValue}
            query={query}
            onQueryChange={setQuery}
            suggestions={suggestions}
            max={state === 'full' ? 5 : 10}
            hint="Pick what you love. Others with the same tags show up first."
          />
      </Specimen>
    </ShowcasePage>
  );
}

export function SliderPage() {
  const [age, setAge] = useState<[number, number]>([25, 38]);
  const [score, setScore] = useState<[number, number]>([0, 100]);
  const [distance, setDistance] = useState(50);
  return (
    <ShowcasePage slug="slider">
      <Specimen title="Two thumbs" layout="column">
        <RangeSlider
          label="Age"
          value={age}
          onChange={setAge}
          min={18}
          max={99}
          thumbLabels={['Minimum age', 'Maximum age']}
          format={(value) => (value === 99 ? '99+' : String(value))}
        />
        <RangeSlider
          label="Popularity Score"
          value={score}
          onChange={setScore}
          min={0}
          max={100}
          thumbLabels={['Minimum Popularity Score', 'Maximum Popularity Score']}
        />
      </Specimen>
      <Specimen title="One thumb" layout="column">
        <Slider
          label="Maximum distance"
          value={distance}
          onChange={setDistance}
          min={1}
          max={501}
          format={(value) => (value > 500 ? 'No limit' : `${value} km`)}
        />
        <Slider label="Disabled" value={20} onChange={setDistance} min={1} max={501} disabled />
      </Specimen>
    </ShowcasePage>
  );
}

export function FormErrorBannerPage() {
  return (
    <ShowcasePage slug="form-error-banner">
      <Specimen title="Form-level error" layout="column">
        <FormErrorBanner message="Wrong username or password." />
        <FormErrorBanner message="Too many attempts. Try again in a few minutes." />
      </Specimen>
    </ShowcasePage>
  );
}
