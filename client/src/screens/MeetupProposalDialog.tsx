import clsx from 'clsx';
import { CalendarPlus, Check, MapPin, Search } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../ui/Button.tsx';
import { Dialog, DialogClose } from '../ui/Dialog.tsx';
import { FieldError } from '../ui/Field.tsx';
import { FormErrorBanner } from '../ui/FormErrorBanner.tsx';
import { PlaceMap } from '../ui/meetup.tsx';
import { TextArea } from '../ui/TextArea.tsx';
import { TextField } from '../ui/TextField.tsx';
import type { FieldErrors, LocationCandidate } from '../ui/types.ts';

export const MAX_NOTE_LENGTH = 500;

export type MeetupProposal = { startsAt: string; place: LocationCandidate | null; note: string };

type MeetupProposalDialogProps = {
  otherName: string;
  trigger?: ReactNode;
  defaultOpen?: boolean;
  onSearch: (query: string) => void;
  searching?: boolean;
  candidates?: LocationCandidate[] | null;
  onSubmit: (proposal: MeetupProposal) => void;
  submitting?: boolean;
  errors?: FieldErrors<keyof MeetupProposal>;
  formError?: string;
  initial?: Partial<MeetupProposal> & { query?: string };
  tiles?: boolean;
};

export function ProposeMeetupButton() {
  return (
    <Button variant="secondary" icon={CalendarPlus}>
      Propose a Meetup
    </Button>
  );
}

export function MeetupProposalDialog({
  otherName,
  trigger = <ProposeMeetupButton />,
  defaultOpen,
  onSearch,
  searching = false,
  candidates,
  onSubmit,
  submitting = false,
  errors = {},
  formError,
  initial = {},
  tiles,
}: MeetupProposalDialogProps) {
  const [startsAt, setStartsAt] = useState(initial.startsAt ?? '');
  const [query, setQuery] = useState(initial.query ?? '');
  const [place, setPlace] = useState<LocationCandidate | null>(initial.place ?? null);
  const [note, setNote] = useState(initial.note ?? '');

  function search(event: FormEvent) {
    event.preventDefault();
    onSearch(query);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit({ startsAt, place, note });
  }

  return (
    <Dialog title={`Propose a Meetup to ${otherName}`} description="Pick a time and a public place. They can accept or decline." defaultOpen={defaultOpen} trigger={trigger}>
      <div className="flex flex-col gap-sm">
        {formError && <FormErrorBanner message={formError} />}
        <TextField
          label="Date and time"
          type="datetime-local"
          hint="At least one hour from now and within 90 days."
          value={startsAt}
          onChange={setStartsAt}
          error={errors.startsAt}
          form="meetup-proposal"
        />
        <form noValidate onSubmit={search} role="search" aria-label="Place" className="flex flex-col gap-2xs">
          <div className="flex flex-col gap-xs md:flex-row md:items-end">
            <div className="grow">
              <TextField label="Place" hint="A cafe, a park, a museum..." value={query} onChange={setQuery} />
            </div>
            <Button type="submit" variant="secondary" icon={Search} loading={searching}>
              Search
            </Button>
          </div>
          {candidates && candidates.length === 0 && <p className="text-small text-text-muted">No place found. Try another name.</p>}
          {candidates && candidates.length > 0 && (
            <ul aria-label="Places found" className="flex flex-col gap-3xs">
              {candidates.map((candidate) => {
                const chosen = place?.label === candidate.label;
                return (
                  <li key={candidate.label}>
                    <button
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => setPlace(candidate)}
                      className={clsx(
                        'flex w-full touch-target items-center gap-2xs rounded-control border px-xs text-left',
                        chosen ? 'border-primary bg-primary-subtle text-on-primary-subtle' : 'border-border hover:bg-surface-muted',
                      )}
                    >
                      {chosen ? <Check aria-hidden="true" className="size-icon shrink-0" /> : <MapPin aria-hidden="true" className="size-icon shrink-0" />}
                      {candidate.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {errors.place && <FieldError id="meetup-place-error" message={errors.place} />}
        </form>
        {place && <PlaceMap place={place} tiles={tiles} />}
        <form id="meetup-proposal" noValidate onSubmit={submit} className="flex flex-col gap-sm">
          <TextArea label="Note (optional)" maxLength={MAX_NOTE_LENGTH} rows={3} value={note} onChange={setNote} error={errors.note} />
          <div className="flex flex-wrap justify-end gap-xs">
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button type="submit" loading={submitting}>
              Send
            </Button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
