import { LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../ui/Button.tsx';
import { ProfileCard } from '../ui/ProfileCard.tsx';
import { ListRowSkeleton, Loading, ProfileCardSkeleton } from '../ui/Skeleton.tsx';
import type { ProfileCardData } from '../ui/types.ts';

export function profilePath(id: string): string {
  return `/profiles/${id}`;
}

export function AuthPanel({ title, intro, children, footer }: { title: string; intro?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-dialog flex-col gap-md">
      <div className="flex flex-col gap-2xs">
        <h1 className="text-title">{title}</h1>
        {intro && <p className="text-text-muted">{intro}</p>}
      </div>
      <div className="flex flex-col gap-sm rounded-card bg-surface p-md shadow-card">{children}</div>
      {footer && <div className="flex flex-col items-center gap-2xs text-center text-small">{footer}</div>}
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-xs">
      <h1 className="text-title">{title}</h1>
      {children}
    </div>
  );
}

export function PendingNotice({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-2xs text-text-muted">
      <LoaderCircle aria-hidden="true" className="size-icon motion-safe:animate-spin" />
      {label}
    </p>
  );
}

export function ProfileGrid({ profiles }: { profiles: ProfileCardData[] }) {
  return (
    <ul className="grid grid-cols-2 gap-sm md:grid-cols-3">
      {profiles.map((profile) => (
        <li key={profile.id}>
          <ProfileCard profile={profile} to={profilePath(profile.id)} />
        </li>
      ))}
    </ul>
  );
}

export function ProfileGridSkeleton({ label }: { label: string }) {
  return (
    <Loading label={label} className="grid grid-cols-2 gap-sm md:grid-cols-3">
      {[1, 2, 3, 4, 5, 6].map((key) => (
        <ProfileCardSkeleton key={key} />
      ))}
    </Loading>
  );
}

export function LoadMore({ onLoadMore, loading = false }: { onLoadMore?: () => void; loading?: boolean }) {
  if (!onLoadMore) return null;
  return (
    <div className="flex justify-center">
      <Button variant="secondary" loading={loading} onClick={onLoadMore}>
        Load more
      </Button>
    </div>
  );
}

export function ListSkeleton({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <Loading label={label} className="flex flex-col">
      {Array.from({ length: rows }, (_, index) => (
        <ListRowSkeleton key={index} />
      ))}
    </Loading>
  );
}

export function ListPanel({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-sm rounded-card bg-surface p-xs shadow-card md:p-sm">{children}</div>;
}
