import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { textLinkClasses } from '../ui/TextLink.tsx';
import { COMPONENTS } from './registry.ts';

export function useShowcaseState(fallback: string): string {
  const [params] = useSearchParams();
  return params.get('state') ?? fallback;
}

export function ShowcasePage({ slug, children }: { slug: string; children: ReactNode }) {
  const entry = COMPONENTS.find((candidate) => candidate.slug === slug);
  const state = useShowcaseState(entry?.states?.[0] ?? '');
  return (
    <div className="flex flex-col gap-lg">
      <div className="flex flex-col gap-2xs">
        <Link to="/_design" className={clsx(textLinkClasses, 'self-start text-small')}>
          Design system
        </Link>
        <p className="text-small text-text-muted">{entry?.group}</p>
        <h1 className="text-title">{entry?.name ?? slug}</h1>
        {entry?.states && entry.states.length > 1 && (
          <nav aria-label="States" className="flex flex-wrap gap-xs">
            {entry.states.map((candidate) => (
              <Link
                key={candidate}
                to={`?state=${candidate}`}
                aria-current={candidate === state ? 'page' : undefined}
                className={clsx(textLinkClasses, candidate === state && 'font-strong no-underline')}
              >
                {candidate}
              </Link>
            ))}
          </nav>
        )}
      </div>
      {children}
    </div>
  );
}

export type SpecimenLayout = 'row' | 'column' | 'list' | 'cards' | 'halves' | 'thirds';

const LAYOUTS: Record<SpecimenLayout, string> = {
  row: 'flex flex-wrap gap-sm',
  column: 'flex flex-col gap-sm',
  list: 'flex flex-col gap-3xs',
  cards: 'grid grid-cols-2 gap-sm md:grid-cols-3',
  halves: 'grid gap-sm md:grid-cols-2',
  thirds: 'grid gap-sm md:grid-cols-3',
};

type SpecimenProps = { title: string; layout?: SpecimenLayout; className?: string; children: ReactNode };

export function Specimen({ title, layout = 'row', className, children }: SpecimenProps) {
  return (
    <section className="flex flex-col gap-xs">
      <h2 className="text-subheading">{title}</h2>
      <div className={clsx('rounded-card border border-border bg-surface p-sm', LAYOUTS[layout], className)}>{children}</div>
    </section>
  );
}
