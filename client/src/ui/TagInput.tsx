import clsx from 'clsx';
import { useId, useState, type KeyboardEvent } from 'react';
import { describedBy, FieldError, inputClasses } from './Field.tsx';
import { TagChip } from './TagChip.tsx';

type TagInputProps = {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  query: string;
  onQueryChange: (query: string) => void;
  suggestions: string[];
  max?: number;
  hint?: string;
  error?: string;
  allowNew?: boolean;
};

export function normaliseTag(name: string): string {
  return name.trim().toLowerCase().replace(/^#+/, '');
}

export function TagInput({
  label,
  value,
  onChange,
  query,
  onQueryChange,
  suggestions,
  max = 10,
  hint,
  error,
  allowNew = true,
}: TagInputProps) {
  const id = useId();
  const listId = `${id}-suggestions`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const countId = `${id}-count`;
  const [active, setActive] = useState(-1);
  const options = suggestions.filter((suggestion) => !value.includes(suggestion));
  const full = value.length >= max;
  const expanded = !full && query.trim() !== '' && options.length > 0;

  function add(name: string) {
    const tag = normaliseTag(name);
    if (tag === '' || value.includes(tag) || full) return;
    onChange([...value, tag]);
    onQueryChange('');
    setActive(-1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && expanded) {
      event.preventDefault();
      setActive((active + 1) % options.length);
    } else if (event.key === 'ArrowUp' && expanded) {
      event.preventDefault();
      setActive((active - 1 + options.length) % options.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (active >= 0 && expanded) add(options[active]);
      else if (allowNew) add(query);
    } else if (event.key === 'Escape') {
      setActive(-1);
      onQueryChange('');
    } else if (event.key === 'Backspace' && query === '' && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className="flex flex-col gap-3xs">
      <label htmlFor={id} className="font-label">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-small text-text-muted">
          {hint}
        </p>
      )}
      {value.length > 0 && (
        <ul aria-label={`Chosen ${label}`} className="flex flex-wrap gap-2xs">
          {value.map((tag) => (
            <li key={tag}>
              <TagChip name={tag} onRemove={() => onChange(value.filter((other) => other !== tag))} />
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
          aria-describedby={describedBy(hint && hintId, countId, error && errorId)}
          aria-invalid={error ? true : undefined}
          disabled={full}
          value={query}
          placeholder={full ? `${max} of ${max} chosen` : 'Type a tag, then Enter'}
          onChange={(event) => {
            onQueryChange(event.target.value);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          className={inputClasses()}
        />
        <div
          id={listId}
          role="listbox"
          aria-label={`${label} suggestions`}
          hidden={!expanded}
          className="absolute inset-x-none top-full z-40 mt-3xs flex flex-col rounded-control border border-border bg-surface-raised p-3xs shadow-overlay"
        >
          {options.map((option, index) => (
            <div
              key={option}
              id={`${listId}-${index}`}
              role="option"
              tabIndex={-1}
              aria-selected={index === active}
              onMouseDown={(event) => {
                event.preventDefault();
                add(option);
              }}
              className={clsx(
                'flex min-h-touch cursor-pointer items-center rounded-chip px-xs md:min-h-touch-compact md:py-3xs',
                index === active && 'bg-primary-subtle text-on-primary-subtle',
              )}
            >
              #{option}
            </div>
          ))}
        </div>
      </div>
      <p id={countId} className="text-small text-text-muted">
        {value.length} of {max} tags
      </p>
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}
