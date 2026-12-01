import { MapPin, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { commonTagsLabel, DISTANCE_BANDS, initials } from './format.ts';
import type { ProfileCardData } from './types.ts';

export function ProfileCard({ profile, to }: { profile: ProfileCardData; to: string }) {
  return (
    <Link
      to={to}
      className="group flex flex-col overflow-hidden rounded-card bg-surface shadow-card transition-shadow hover:shadow-overlay"
    >
      <div className="relative aspect-portrait bg-surface-muted">
        {profile.profilePictureUrl ? (
          <img
            src={profile.profilePictureUrl}
            alt={profile.firstName}
            className="size-full object-cover"
          />
        ) : (
          <span aria-hidden="true" className="flex size-full items-center justify-center text-title font-heading text-text-muted">
            {initials(profile.firstName)}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-3xs p-xs">
        <p className="text-lead">
          <span className="font-strong group-hover:underline">{profile.firstName}</span>, {profile.age}
        </p>
        <p className="flex items-center gap-3xs text-small text-text-muted">
          <MapPin aria-hidden="true" className="size-icon-sm shrink-0" />
          {profile.locationLabel}, {DISTANCE_BANDS[profile.distanceBand].toLowerCase()}
        </p>
        <p className="flex items-center gap-3xs text-small text-text-muted">
          <Sparkles aria-hidden="true" className="size-icon-sm shrink-0" />
          {commonTagsLabel(profile.commonTagsCount)}
        </p>
      </div>
    </Link>
  );
}
