import clsx from 'clsx';
import { Link } from 'react-router';
import { LEA, ME, NOTIFICATIONS, NOW } from '../../fixtures/people.ts';
import { ProfilePicture } from '../../ui/ProfilePicture.tsx';
import { AppShell } from '../../ui/shell/AppShell.tsx';
import type { Visitor } from '../../ui/shell/visitor.ts';
import { textLinkClasses } from '../../ui/TextLink.tsx';
import { Toast } from '../../ui/Toast.tsx';
import { SHELL_STATES } from '../registry.ts';
import { useShowcaseState } from '../ShowcasePage.tsx';

function visitorOf(state: string): Visitor {
  if (state === 'logged-out') return { state: 'logged-out' };
  if (state === 'incomplete' || state === 'onboarding-gate') return { state: 'incomplete', user: ME };
  if (state === 'complete-no-unread') return { state: 'complete', user: ME, counts: { unreadConversations: 0, unreadNotifications: 0 } };
  return { state: 'complete', user: ME, counts: { unreadConversations: 2, unreadNotifications: 3 } };
}

function isWide(): boolean {
  const breakpoint = getComputedStyle(document.documentElement).getPropertyValue('--breakpoint-md').trim();
  return window.matchMedia(`(min-width: ${breakpoint})`).matches;
}

export function ShellPage() {
  const state = useShowcaseState(SHELL_STATES[0]);
  return (
    <AppShell
      visitor={visitorOf(state)}
      onLogout={() => {}}
      notifications={NOTIFICATIONS}
      notificationsOpen={state === 'notifications-open' && isWide()}
      now={NOW}
      onboardingGate={state === 'onboarding-gate'}
      toasts={
        state === 'toast' && (
          <Toast
            tone="romance"
            defaultOpen
            duration={Number.POSITIVE_INFINITY}
            title={`It's mutual! You can now chat with ${LEA.firstName}.`}
            leading={<ProfilePicture name={LEA.firstName} src={LEA.profilePictureUrl} size="sm" decorative />}
            action={{ label: 'Chat', altText: `Open your conversation with ${LEA.firstName}`, onClick: () => {} }}
          />
        )
      }
    >
      <div className="flex flex-col gap-md">
        <div className="flex flex-col gap-2xs">
          <Link to="/_design" className={clsx(textLinkClasses, 'self-start text-small')}>
            Design system
          </Link>
          <h1 className="text-title">Shell</h1>
          <nav aria-label="Visitor states" className="flex flex-wrap gap-xs">
            {SHELL_STATES.map((candidate) => (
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
        </div>
        <div className="flex items-center justify-center rounded-card border-2 border-dashed border-border-strong px-md py-xl text-center text-text-muted">
          The screen renders here.
        </div>
      </div>
    </AppShell>
  );
}
