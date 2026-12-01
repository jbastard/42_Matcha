import type { Gender } from './types.ts';
import { RadioGroup } from './RadioGroup.tsx';

type Choice = 'man' | 'woman' | 'everyone';

const OPTIONS: { value: Choice; label: string }[] = [
  { value: 'man', label: 'Men' },
  { value: 'woman', label: 'Women' },
  { value: 'everyone', label: 'Everyone' },
];

function choiceOf(genders: Gender[]): Choice {
  if (genders.length === 1) return genders[0];
  return 'everyone';
}

function gendersOf(choice: Choice): Gender[] {
  return choice === 'everyone' ? ['man', 'woman'] : [choice];
}

export function interestedInLabel(genders: Gender[]): string {
  return OPTIONS.find((option) => option.value === choiceOf(genders))?.label ?? 'Everyone';
}

type GenderSetPickerProps = {
  value: Gender[];
  onChange: (value: Gender[]) => void;
  error?: string;
  disabled?: boolean;
};

export function GenderSetPicker({ value, onChange, error, disabled }: GenderSetPickerProps) {
  return (
    <RadioGroup
      legend="Interested in"
      name="interested-in"
      value={choiceOf(value)}
      onChange={(choice) => onChange(gendersOf(choice))}
      options={OPTIONS}
      error={error}
      disabled={disabled}
    />
  );
}
