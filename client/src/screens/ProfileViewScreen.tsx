import { MapPin, MessageCircle, UserRoundX } from 'lucide-react';
import type { ReactNode } from 'react';
import { ButtonLink } from '../ui/Button.tsx';
import { ConnectionBanner } from '../ui/ConnectionBanner.tsx';
import { CrushButton } from '../ui/CrushButton.tsx';
import { EmptyState } from '../ui/EmptyState.tsx';
import { interestedInLabel } from '../ui/GenderSetPicker.tsx';
import { PhotoCarousel } from '../ui/PhotoCarousel.tsx';
import { PopularityScore } from '../ui/PopularityScore.tsx';
import { PresenceIndicator } from '../ui/PresenceIndicator.tsx';
import { BlockAction, FakeReportAction } from '../ui/SafetyActions.tsx';
import { Loading, Skeleton, TextSkeleton } from '../ui/Skeleton.tsx';
import { TagChip } from '../ui/TagChip.tsx';
import type { Gender, ProfileDetailData } from '../ui/types.ts';

const GENDER_LABEL: Record<Gender, string> = { man: 'Man', woman: 'Woman' };

type ProfileViewScreenProps =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | {
      status: 'ready';
      profile: ProfileDetailData;
      myTags: string[];
      hasProfilePicture: boolean;
      justConnected?: boolean;
      onCrush: () => void;
      onUncrush: () => void;
      crushPending?: boolean;
      onBlock: () => void;
      onFakeReport: () => void;
      safetyPending?: boolean;
      meetupAction?: ReactNode;
    };

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-small text-text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <>
      <h1 className="sr-only">Profile</h1>
      <Loading label="Loading the profile" className="grid gap-md md:grid-cols-2">
        <Skeleton className="aspect-portrait w-full rounded-card" />
        <div className="flex flex-col gap-sm">
          <Skeleton className="h-lg w-2/3" />
          <Skeleton className="h-sm w-1/3" />
          <TextSkeleton lines={4} />
        </div>
      </Loading>
    </>
  );
}

export function ProfileViewScreen(props: ProfileViewScreenProps) {
  if (props.status === 'loading') return <ProfileSkeleton />;
  if (props.status === 'unavailable') {
    return (
      <div className="flex flex-col items-center gap-sm">
        <h1 className="text-title">Profile unavailable</h1>
        <EmptyState
          icon={UserRoundX}
          message="This profile isn't available. It may have been removed or hidden."
          action={<ButtonLink to="/discover">Back to Discover</ButtonLink>}
        />
      </div>
    );
  }

  const { profile, myTags, hasProfilePicture, justConnected, onCrush, onUncrush, crushPending, onBlock, onFakeReport, safetyPending, meetupAction } = props;
  const { relation, conversationId } = profile;
  const chatPath = conversationId ? `/chat/${conversationId}` : null;
  const sortedTags = [...profile.tags].sort((a, b) => Number(myTags.includes(b)) - Number(myTags.includes(a)));

  return (
    <div className="flex flex-col gap-md">
      {justConnected && chatPath && <ConnectionBanner name={profile.firstName} conversationTo={chatPath} />}
      <div className="grid gap-md md:grid-cols-2">
        <PhotoCarousel name={profile.firstName} photos={profile.photos} />
        <div className="flex flex-col gap-md">
          <div className="flex flex-col gap-3xs">
            <h1 className="text-title">
              {profile.firstName} {profile.lastName}, {profile.age}
            </h1>
            <p className="text-text-muted">@{profile.username}</p>
            <PresenceIndicator presence={profile} />
            <p className="flex items-center gap-2xs text-small text-text-muted">
              <MapPin aria-hidden="true" className="size-icon-sm shrink-0" />
              {profile.locationLabel}, {profile.distanceKm} km away
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-xs">
            <CrushButton
              name={profile.firstName}
              relation={relation}
              hasProfilePicture={hasProfilePicture}
              onCrush={onCrush}
              onUncrush={onUncrush}
              pending={crushPending}
            />
            {relation.connected && chatPath && (
              <ButtonLink to={chatPath} variant="secondary" icon={MessageCircle}>
                Message
              </ButtonLink>
            )}
            {relation.connected && meetupAction}
          </div>
          <PopularityScore score={profile.popularityScore} />
          <dl className="grid grid-cols-2 gap-sm">
            <Fact label="Gender">{GENDER_LABEL[profile.gender]}</Fact>
            <Fact label="Interested in">{interestedInLabel(profile.interestedIn)}</Fact>
          </dl>
          <section aria-labelledby="profile-biography" className="flex flex-col gap-2xs">
            <h2 id="profile-biography" className="text-subheading">
              Biography
            </h2>
            <p className="whitespace-pre-line">{profile.biography}</p>
          </section>
          <section aria-labelledby="profile-tags" className="flex flex-col gap-2xs">
            <h2 id="profile-tags" className="text-subheading">
              Interest Tags
            </h2>
            <ul className="flex flex-wrap gap-2xs">
              {sortedTags.map((tag) => (
                <li key={tag}>
                  <TagChip name={tag} common={myTags.includes(tag)} />
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="profile-safety" className="flex flex-col gap-2xs border-t border-border pt-sm">
            <h2 id="profile-safety" className="text-small font-label text-text-muted">
              Something wrong?
            </h2>
            <div className="flex flex-wrap gap-xs">
              <BlockAction name={profile.firstName} onConfirm={onBlock} pending={safetyPending} />
              <FakeReportAction name={profile.firstName} onConfirm={onFakeReport} pending={safetyPending} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
