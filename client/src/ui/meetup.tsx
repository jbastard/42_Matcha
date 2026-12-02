import clsx from 'clsx';
import { CalendarClock, ExternalLink, MapPin } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from './Button.tsx';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { dayAndTime } from './format.ts';
import { MapView } from './MapView.tsx';
import { ProfilePicture } from './ProfilePicture.tsx';
import type { MeetupData } from './types.ts';

export function meetupStatusText(meetup: MeetupData): string {
  const name = meetup.other.username;
  switch (meetup.status) {
    case 'proposed':
      return meetup.role === 'proposer' ? `Waiting for ${name}'s answer` : `${name} proposed it`;
    case 'accepted':
      return 'Accepted';
    case 'declined':
      return meetup.role === 'proposer' ? `Declined by ${name}` : 'You declined';
    case 'cancelled':
      if (meetup.cancelledBy === 'connection') return 'Cancelled, you are no longer connected';
      return meetup.cancelledBy === 'me' ? 'You cancelled' : `Cancelled by ${name}`;
    case 'expired':
      return 'Expired without an answer';
    case 'past':
      return 'Took place';
  }
}

function osmLink({ lat, lng }: { lat: number; lng: number }): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;
}

export function PlaceMap({ place, tiles }: { place: { label: string; lat: number; lng: number }; tiles?: boolean }) {
  return (
    <MapView
      label={`Map of ${place.label}`}
      center={place}
      zoom={14}
      you={null}
      points={[{ id: 'place', ...place }]}
      interactive={false}
      tiles={tiles}
      className="h-map-sm"
    />
  );
}

type MeetupCardProps = {
  meetup: MeetupData;
  onAccept: () => void;
  onDecline: () => void;
  onCancel: () => void;
  pending?: boolean;
  tiles?: boolean;
};

export function MeetupCard({ meetup, onAccept, onDecline, onCancel, pending = false, tiles }: MeetupCardProps) {
  const invited = meetup.status === 'proposed' && meetup.role === 'invitee';
  const cancellable = meetup.status === 'accepted' || (meetup.status === 'proposed' && meetup.role === 'proposer');
  return (
    <section aria-labelledby={`meetup-${meetup.id}`} className="flex flex-col gap-sm rounded-card border border-border bg-surface p-sm shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2xs">
        <h2 id={`meetup-${meetup.id}`} className="text-subheading">
          Meetup
        </h2>
        <p className={clsx('rounded-pill px-2xs text-small font-label', meetup.status === 'accepted' ? 'bg-success-subtle text-on-success-subtle' : 'bg-surface-muted text-text')}>
          {meetupStatusText(meetup)}
        </p>
      </div>
      <div className="grid gap-sm md:grid-cols-2">
        <div className="flex flex-col gap-2xs">
          <p className="flex items-center gap-2xs">
            <CalendarClock aria-hidden="true" className="size-icon shrink-0 text-primary" />
            <time dateTime={meetup.startsAt}>{dayAndTime(meetup.startsAt)}</time>
          </p>
          <p className="flex items-start gap-2xs">
            <MapPin aria-hidden="true" className="size-icon shrink-0 text-primary" />
            {meetup.place.label}
          </p>
          {meetup.note && <p className="whitespace-pre-line text-text-muted">{meetup.note}</p>}
          <a href={osmLink(meetup.place)} target="_blank" rel="noreferrer" className="flex items-center gap-3xs self-start text-small font-label text-primary underline">
            Open in OpenStreetMap
            <ExternalLink aria-hidden="true" className="size-icon-sm" />
            <span className="sr-only">(opens a new tab)</span>
          </a>
        </div>
        <PlaceMap place={meetup.place} tiles={tiles} />
      </div>
      {(invited || cancellable) && (
        <div className="flex flex-wrap justify-end gap-xs border-t border-border pt-sm">
          {invited && (
            <>
              <Button variant="secondary" size="sm" disabled={pending} onClick={onDecline}>
                Decline
              </Button>
              <Button size="sm" loading={pending} onClick={onAccept}>
                Accept
              </Button>
            </>
          )}
          {cancellable && (
            <ConfirmDialog
              title="Cancel this Meetup?"
              description={`${meetup.other.username} gets a notification. You can propose another one afterwards.`}
              confirmLabel="Cancel the Meetup"
              onConfirm={onCancel}
              pending={pending}
              trigger={
                <Button variant="secondary" size="sm">
                  Cancel
                </Button>
              }
            />
          )}
        </div>
      )}
    </section>
  );
}

export function MeetupRow({ meetup }: { meetup: MeetupData }) {
  return (
    <Link to={`/chat/${meetup.conversationId}`} className="group flex items-center gap-xs rounded-card p-2xs hover:bg-surface-muted">
      <ProfilePicture name={meetup.other.username} src={meetup.other.profilePictureUrl} decorative />
      <div className="flex min-w-none grow flex-col">
        <p className="font-label group-hover:underline">{meetup.other.username}</p>
        <p className="text-small text-text-muted">
          <time dateTime={meetup.startsAt}>{dayAndTime(meetup.startsAt)}</time>, {meetup.place.label}
        </p>
        <p className="text-small">{meetupStatusText(meetup)}</p>
      </div>
    </Link>
  );
}
