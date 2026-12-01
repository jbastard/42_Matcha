import { Compass, Heart, MessageCircle } from 'lucide-react';
import { ButtonLink } from '../../ui/Button.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { ErrorState } from '../../ui/ErrorState.tsx';
import { InlineAlert } from '../../ui/InlineAlert.tsx';
import { OnboardingGate } from '../../ui/OnboardingGate.tsx';
import {
  ListRowSkeleton,
  Loading,
  MessageSkeleton,
  ProfileCardSkeleton,
  TextSkeleton,
} from '../../ui/Skeleton.tsx';
import { ShowcasePage, Specimen } from '../ShowcasePage.tsx';

export function SkeletonPage() {
  return (
    <ShowcasePage slug="skeleton">
      <Specimen title="Profile Cards" layout="column">
        <Loading label="Loading suggestions" className="grid grid-cols-2 gap-sm md:grid-cols-3">
          <ProfileCardSkeleton />
          <ProfileCardSkeleton />
          <ProfileCardSkeleton />
        </Loading>
      </Specimen>
      <Specimen title="List rows" layout="column">
        <Loading label="Loading conversations">
          <ListRowSkeleton />
          <ListRowSkeleton />
        </Loading>
      </Specimen>
      <Specimen title="Messages" layout="column">
        <Loading label="Loading messages" className="flex flex-col gap-xs">
          <MessageSkeleton />
          <MessageSkeleton mine />
          <MessageSkeleton />
        </Loading>
      </Specimen>
      <Specimen title="Text" layout="column">
        <Loading label="Loading profile">
          <TextSkeleton />
        </Loading>
      </Specimen>
    </ShowcasePage>
  );
}

export function EmptyStatePage() {
  return (
    <ShowcasePage slug="empty-state">
      <Specimen title="Crushes received" layout="column">
        <EmptyState icon={Heart} message="No crushes yet. Go say hi." action={<ButtonLink to="/discover">Discover people</ButtonLink>} />
      </Specimen>
      <Specimen title="Conversations" layout="column">
        <EmptyState
          icon={MessageCircle}
          message="No conversations yet. Crush on someone who crushes back, then say hello."
          action={
            <ButtonLink to="/discover" variant="secondary" icon={Compass}>
              Discover
            </ButtonLink>
          }
        />
      </Specimen>
    </ShowcasePage>
  );
}

export function ErrorStatePage() {
  return (
    <ShowcasePage slug="error-state">
      <Specimen title="Could not load" layout="column">
        <ErrorState message="We couldn't load your suggestions." onRetry={() => {}} />
      </Specimen>
      <Specimen title="Retrying" layout="column">
        <ErrorState message="We couldn't load your conversations." onRetry={() => {}} retrying />
      </Specimen>
    </ShowcasePage>
  );
}

export function InlineAlertPage() {
  return (
    <ShowcasePage slug="inline-alert">
      <Specimen title="Tones" layout="column">
        <OnboardingGate />
        <InlineAlert tone="info">We sent a link to lea@example.com. Open it to confirm your new address.</InlineAlert>
        <InlineAlert tone="success" title="Password changed">You stay logged in here. Other devices were logged out.</InlineAlert>
        <InlineAlert tone="warning" action={<ButtonLink to="/me" size="sm" variant="secondary">Add a photo</ButtonLink>}>
          Add a Profile Picture so others can see you.
        </InlineAlert>
        <InlineAlert tone="danger">This link is invalid or has expired.</InlineAlert>
      </Specimen>
    </ShowcasePage>
  );
}
