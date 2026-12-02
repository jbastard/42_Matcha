import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ME, NOTIFICATIONS, NOW } from '../fixtures/people.ts';
import { AppShell } from '../ui/shell/AppShell.tsx';
import type { Visitor } from '../ui/shell/visitor.ts';
import { textLinkClasses } from '../ui/TextLink.tsx';
import { BONUS, SCREENS } from './registry.ts';
import { useShowcaseState } from './ShowcasePage.tsx';

export const noop = () => {};

export const VISITORS = {
  loggedOut: { state: 'logged-out' } satisfies Visitor,
  incomplete: { state: 'incomplete', user: ME } satisfies Visitor,
  complete: { state: 'complete', user: ME, counts: { unreadConversations: 1, unreadNotifications: 3 } } satisfies Visitor,
};

export function useScreenState(slug: string): string {
  const entry = [...SCREENS, ...BONUS].find((candidate) => candidate.slug === slug);
  return useShowcaseState(entry?.states?.[0] ?? 'default');
}

type ScreenFrameProps = {
  slug: string;
  visitor: Visitor;
  onboardingGate?: boolean;
  bonus?: boolean;
  overlay?: ReactNode;
  children: ReactNode;
};

export function ScreenFrame({ slug, visitor, onboardingGate, bonus = false, overlay, children }: ScreenFrameProps) {
  const entry = (bonus ? BONUS : SCREENS).find((candidate) => candidate.slug === slug);
  const state = useScreenState(slug);
  return (
    <AppShell
      visitor={visitor}
      onLogout={noop}
      notifications={NOTIFICATIONS}
      now={NOW}
      onboardingGate={onboardingGate}
      withMap={bonus}
      toasts={overlay}
    >
      <div className="flex flex-col gap-md">
        <nav
          aria-label="Showcase"
          className="flex flex-wrap items-baseline gap-x-sm gap-y-2xs rounded-card border-2 border-dashed border-border-strong px-sm py-xs text-small"
        >
          <Link to="/_design" className={textLinkClasses}>
            Design system
          </Link>
          <span className="font-label text-text-muted">{entry?.name ?? slug}:</span>
          {entry?.states?.map((candidate) => (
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
        {children}
      </div>
    </AppShell>
  );
}
