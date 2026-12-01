import type { ReactNode } from 'react';

export function RelationStatus({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="inline-flex min-h-touch items-center gap-2xs rounded-pill bg-accent-subtle px-md font-label text-on-accent-subtle">
      {icon}
      {children}
    </p>
  );
}
