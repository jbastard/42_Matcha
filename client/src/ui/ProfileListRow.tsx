import { Link } from 'react-router';
import { ProfilePicture } from './ProfilePicture.tsx';
import { DISTANCE_BANDS, relativeTime } from './format.ts';
import type { ProfileCardData } from './types.ts';

type ProfileListRowProps = {
  profile: ProfileCardData;
  to: string;
  event: 'visited' | 'crushed';
  at: string;
  now?: Date;
};

const EVENTS = { visited: 'Visited your profile', crushed: 'Has a crush on you' };

export function ProfileListRow({ profile, to, event, at, now }: ProfileListRowProps) {
  return (
    <Link to={to} className="group flex items-center gap-xs rounded-card p-2xs hover:bg-surface-muted">
      <ProfilePicture name={profile.firstName} src={profile.profilePictureUrl} decorative />
      <div className="flex min-w-none grow flex-col">
        <p>
          <span className="font-strong group-hover:underline">{profile.firstName}</span>, {profile.age}
        </p>
        <p className="truncate text-small text-text-muted">
          {profile.locationLabel}, {DISTANCE_BANDS[profile.distanceBand].toLowerCase()}
        </p>
      </div>
      <p className="shrink-0 text-right text-small text-text-muted">
        {EVENTS[event]}
        <br />
        <time dateTime={at}>{relativeTime(at, now)}</time>
      </p>
    </Link>
  );
}
