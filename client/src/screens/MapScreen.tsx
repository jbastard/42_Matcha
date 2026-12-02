import { MapPinOff, RefreshCw, SlidersHorizontal, UserRoundX, X, ZoomIn } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../ui/Button.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { IconButton } from '../ui/IconButton.tsx';
import { type LatLng, type MapPoint, MapView } from '../ui/MapView.tsx';
import { PresenceIndicator } from '../ui/PresenceIndicator.tsx';
import { ProfileCard } from '../ui/ProfileCard.tsx';
import { ProfileCardSkeleton } from '../ui/Skeleton.tsx';
import type { Criteria, ProfileCardData } from '../ui/types.ts';
import { activeCriteriaCount, CriteriaForm, type CriteriaFormProps, criteriaKey } from './browse.tsx';
import { PageTitle, profilePath } from './parts.tsx';

export type MapPreview =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'ready'; card: ProfileCardData & { online: boolean } };

type MapScreenProps = {
  origin: LatLng;
  points: MapPoint[];
  status: 'loading' | 'error' | 'ready';
  capped?: boolean;
  onRetry: () => void;
  criteria: Criteria;
  criteriaForm: Omit<CriteriaFormProps, 'criteria' | 'withDistance'>;
  criteriaOpen?: boolean;
  onCriteriaOpenChange?: (open: boolean) => void;
  onSelect: (id: string) => void;
  onMoveEnd?: Parameters<typeof MapView>[0]['onMoveEnd'];
  preview: MapPreview | null;
  onClosePreview: () => void;
  tiles?: boolean;
};

function Notice({ icon: Icon, children, action }: { icon: typeof ZoomIn; children: string; action?: ReactNode }) {
  return (
    <div role="status" className="pointer-events-auto flex flex-wrap items-center gap-xs rounded-card bg-surface-raised px-sm py-xs shadow-overlay">
      <Icon aria-hidden="true" className="size-icon shrink-0 text-primary" />
      <p className="grow">{children}</p>
      {action}
    </div>
  );
}

function Preview({ preview, onClose }: { preview: MapPreview; onClose: () => void }) {
  return (
    <section aria-label="Profile preview" className="relative flex w-full flex-col gap-2xs rounded-card bg-surface-raised p-xs shadow-overlay">
      <IconButton icon={X} label="Close the preview" onClick={onClose} className="absolute top-2xs right-2xs z-10" variant="secondary" />
      {preview.status === 'loading' && <ProfileCardSkeleton />}
      {preview.status === 'unavailable' && (
        <p className="flex items-center gap-2xs py-md pr-touch">
          <UserRoundX aria-hidden="true" className="size-icon shrink-0 text-text-muted" />
          This profile is no longer available.
        </p>
      )}
      {preview.status === 'ready' && (
        <>
          <ProfileCard profile={preview.card} to={profilePath(preview.card.id)} />
          <PresenceIndicator presence={{ online: preview.card.online, lastSeenAt: null }} />
        </>
      )}
    </section>
  );
}

export function MapScreen({
  origin,
  points,
  status,
  capped = false,
  onRetry,
  criteria,
  criteriaForm,
  criteriaOpen,
  onCriteriaOpenChange,
  onSelect,
  onMoveEnd,
  preview,
  onClosePreview,
  tiles,
}: MapScreenProps) {
  const count = activeCriteriaCount(criteria);
  return (
    <div className="flex flex-col gap-md">
      <PageTitle title="Map">
        <Dialog
          title="Criteria"
          description="Choose who shows on the map. Changes apply when you press Apply."
          open={criteriaOpen}
          onOpenChange={onCriteriaOpenChange}
          trigger={
            <Button variant="secondary" icon={SlidersHorizontal}>
              Criteria{count > 0 && ` (${count})`}
            </Button>
          }
        >
          <CriteriaForm key={criteriaKey(criteria)} criteria={criteria} withDistance={false} {...criteriaForm} />
        </Dialog>
      </PageTitle>
      <div className="relative">
        <MapView
          label="Map of people around you"
          center={origin}
          points={points}
          you={origin}
          onSelect={onSelect}
          onMoveEnd={onMoveEnd}
          tiles={tiles}
          className="h-map"
        />
        <div className="pointer-events-none absolute inset-x-none top-none z-10 flex flex-col gap-2xs p-xs">
          {status === 'loading' && (
            <p role="status" className="pointer-events-auto self-start rounded-pill bg-surface-raised px-sm py-3xs text-small shadow-overlay">
              Loading people around you...
            </p>
          )}
          {status === 'error' && (
            <Notice
              icon={MapPinOff}
              action={
                <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onRetry}>
                  Try again
                </Button>
              }
            >
              We couldn't load the people in view.
            </Notice>
          )}
          {status === 'ready' && points.length === 0 && (
            <Notice icon={ZoomIn}>Nobody in view with these Criteria. Zoom out or Reset them.</Notice>
          )}
          {status === 'ready' && capped && <Notice icon={ZoomIn}>Zoom in to see everyone.</Notice>}
        </div>
        {preview && (
          <div className="mt-xs md:absolute md:top-none md:right-none md:z-10 md:mt-none md:max-h-full md:w-1/4 md:overflow-y-auto md:p-xs">
            <Preview preview={preview} onClose={onClosePreview} />
          </div>
        )}
      </div>
    </div>
  );
}
