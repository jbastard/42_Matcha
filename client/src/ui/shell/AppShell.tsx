import clsx from 'clsx';
import type { ReactNode } from 'react';
import { OnboardingGate } from '../OnboardingGate.tsx';
import { ToastProvider, ToastViewport } from '../Toast.tsx';
import { TooltipProvider } from '../Tooltip.tsx';
import type { NotificationData } from '../types.ts';
import { Footer } from './Footer.tsx';
import { Header } from './Header.tsx';
import { TabBar } from './TabBar.tsx';
import type { Visitor } from './visitor.ts';

type AppShellProps = {
  visitor: Visitor;
  onLogout: () => void;
  loggingOut?: boolean;
  notifications?: NotificationData[];
  onNotificationsOpen?: () => void;
  notificationsOpen?: boolean;
  now?: Date;
  toasts?: ReactNode;
  onboardingGate?: boolean;
  withMap?: boolean;
  children: ReactNode;
};

export function AppShell({
  visitor,
  onLogout,
  loggingOut,
  notifications = [],
  onNotificationsOpen = () => {},
  notificationsOpen,
  now,
  toasts,
  onboardingGate = false,
  withMap = false,
  children,
}: AppShellProps) {
  const complete = visitor.state === 'complete';
  return (
    <TooltipProvider>
      <ToastProvider swipeDirection="right">
        <div className={clsx('flex min-h-dvh flex-col', complete && 'pb-tabbar md:pb-none')}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2xs focus:left-2xs focus:z-50 focus:rounded-pill focus:bg-surface-raised focus:px-sm focus:py-2xs focus:shadow-overlay"
          >
            Skip to content
          </a>
          <Header
            visitor={visitor}
            onLogout={onLogout}
            loggingOut={loggingOut}
            notifications={notifications}
            onNotificationsOpen={onNotificationsOpen}
            notificationsOpen={notificationsOpen}
            now={now}
            withMap={withMap}
          />
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-content flex-1 px-sm py-md md:py-xl">
            {onboardingGate && (
              <div className="mb-md">
                <OnboardingGate />
              </div>
            )}
            {children}
          </main>
          <Footer />
          {complete && <TabBar unreadConversations={visitor.counts.unreadConversations} />}
        </div>
        {toasts}
        <ToastViewport />
      </ToastProvider>
    </TooltipProvider>
  );
}
