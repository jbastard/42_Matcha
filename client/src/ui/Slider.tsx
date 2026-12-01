import * as RadixSlider from '@radix-ui/react-slider';
import { useId } from 'react';

type BaseProps = {
  label: string;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
  disabled?: boolean;
};

type RangeSliderProps = BaseProps & {
  value: [number, number];
  onChange: (value: [number, number]) => void;
  thumbLabels: [string, string];
};

type SliderProps = BaseProps & {
  value: number;
  onChange: (value: number) => void;
};

function Track() {
  return (
    <RadixSlider.Track className="relative h-track grow rounded-pill bg-border-strong">
      <RadixSlider.Range className="absolute h-full rounded-pill bg-primary" />
    </RadixSlider.Track>
  );
}

const THUMB =
  'block size-thumb rounded-circle border-2 border-primary bg-surface shadow-card hover:bg-primary-subtle data-disabled:opacity-60';

const ROOT =
  'relative flex h-touch w-full touch-none items-center select-none data-disabled:cursor-not-allowed md:h-touch-compact';

export function RangeSlider({
  label,
  value,
  onChange,
  thumbLabels,
  min,
  max,
  step = 1,
  format = String,
  disabled,
}: RangeSliderProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3xs">
      <div className="flex items-baseline justify-between gap-xs">
        <span id={id} className="font-label">
          {label}
        </span>
        <output aria-live="polite" className="text-small text-text-muted">
          {format(value[0])} to {format(value[1])}
        </output>
      </div>
      <RadixSlider.Root
        aria-labelledby={id}
        value={value}
        onValueChange={([low, high]) => onChange([low, high])}
        min={min}
        max={max}
        step={step}
        minStepsBetweenThumbs={0}
        disabled={disabled}
        className={ROOT}
      >
        <Track />
        <RadixSlider.Thumb aria-label={thumbLabels[0]} aria-valuetext={format(value[0])} className={THUMB} />
        <RadixSlider.Thumb aria-label={thumbLabels[1]} aria-valuetext={format(value[1])} className={THUMB} />
      </RadixSlider.Root>
    </div>
  );
}

export function Slider({ label, value, onChange, min, max, step = 1, format = String, disabled }: SliderProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3xs">
      <div className="flex items-baseline justify-between gap-xs">
        <span id={id} className="font-label">
          {label}
        </span>
        <output aria-live="polite" className="text-small text-text-muted">
          {format(value)}
        </output>
      </div>
      <RadixSlider.Root
        value={[value]}
        onValueChange={([next]) => onChange(next)}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        className={ROOT}
      >
        <Track />
        <RadixSlider.Thumb aria-labelledby={id} aria-valuetext={format(value)} className={THUMB} />
      </RadixSlider.Root>
    </div>
  );
}
