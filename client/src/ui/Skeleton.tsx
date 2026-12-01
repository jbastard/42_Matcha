import clsx from 'clsx';
import type { ReactNode } from 'react';

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={clsx('block rounded-chip bg-skeleton motion-safe:animate-pulse', className)} />;
}

export function Loading({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function ProfileCardSkeleton() {
  return (
    <div className="flex flex-col gap-2xs">
      <Skeleton className="aspect-portrait w-full rounded-card" />
      <Skeleton className="h-sm w-2/3" />
      <Skeleton className="h-xs w-1/2" />
    </div>
  );
}

export function ListRowSkeleton() {
  return (
    <div className="flex items-center gap-xs py-2xs">
      <Skeleton className="size-picture shrink-0 rounded-circle" />
      <div className="flex grow flex-col gap-3xs">
        <Skeleton className="h-sm w-1/3" />
        <Skeleton className="h-xs w-2/3" />
      </div>
    </div>
  );
}

export function MessageSkeleton({ mine = false }: { mine?: boolean }) {
  return <Skeleton className={clsx('h-xl w-1/2 rounded-card', mine && 'self-end')} />;
}

export function TextSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-2xs">
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className={clsx('h-sm', index === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}
