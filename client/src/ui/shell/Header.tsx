import clsx from 'clsx';
import { Bell, LogOut, MessageCircle, Settings } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { ProfilePicture } from '../ProfilePicture.tsx';
import { Badge } from '../Badge.tsx';
import { Button, ButtonLink } from '../Button.tsx';
import { IconButton, IconLink } from '../IconButton.tsx';
import type { NotificationData } from '../types.ts';
import { Wordmark } from '../Wordmark.tsx';
import { NotificationsPopover } from './NotificationsPopover.tsx';
import { homeOf, type Visitor } from './visitor.ts';

export const DESTINATIONS = [
  { to: '/discover', label: 'Discover' },
  { to: '/search', label: 'Search' },
  { to: '/activity', label: 'Activity' },
];

const MAP_DESTINATION = { to: '/map', label: 'Map' };

function destinationsOf(withMap: boolean) {
  return withMap ? [...DESTINATIONS.slice(0, 2), MAP_DESTINATION, ...DESTINATIONS.slice(2)] : DESTINATIONS;
}

type HeaderProps = {
  visitor: Visitor;
  onLogout: () => void;
  loggingOut?: boolean;
  notifications: NotificationData[];
  onNotificationsOpen: () => void;
  notificationsOpen?: boolean;
  now?: Date;
  withMap?: boolean;
};

function LogoutButtons({ onLogout, loggingOut }: Pick<HeaderProps, 'onLogout' | 'loggingOut'>) {
  return (
    <>
      <span className="hidden md:contents">
        <Button variant="secondary" size="sm" icon={LogOut} loading={loggingOut} onClick={onLogout}>
          Log out
        </Button>
      </span>
      <span className="contents md:hidden">
        <IconButton icon={LogOut} label="Log out" loading={loggingOut} onClick={onLogout} />
      </span>
    </>
  );
}

export function Header({
  visitor,
  onLogout,
  loggingOut,
  notifications,
  onNotificationsOpen,
  notificationsOpen,
  now,
  withMap = false,
}: HeaderProps) {
  return (
    <header className="sticky top-none z-30 border-b border-border bg-surface">
      <div className="mx-auto flex min-h-touch max-w-content items-center gap-xs px-sm py-2xs">
        <Wordmark to={homeOf(visitor)} />
        {visitor.state === 'complete' && (
          <nav aria-label="Main" className="ml-sm hidden md:block">
            <ul className="flex gap-3xs">
              {destinationsOf(withMap).map(({ to, label }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    className={({ isActive }) =>
                      clsx(
                        'flex min-h-touch items-center rounded-pill px-xs font-label',
                        isActive ? 'bg-primary-subtle text-on-primary-subtle' : 'text-text hover:bg-surface-muted',
                      )
                    }
                  >
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="ml-auto flex items-center gap-3xs">
          {visitor.state === 'logged-out' && (
            <>
              <ButtonLink to="/login" variant="ghost" size="sm">
                Log in
              </ButtonLink>
              <ButtonLink to="/register" size="sm">
                Sign up
              </ButtonLink>
            </>
          )}
          {visitor.state === 'incomplete' && (
            <>
              <IconLink to="/settings" icon={Settings} label="Settings" />
              <LogoutButtons onLogout={onLogout} loggingOut={loggingOut} />
            </>
          )}
          {visitor.state === 'complete' && (
            <>
              <span className="hidden md:contents">
                <IconLink to="/chat" icon={MessageCircle} label="Chat">
                  <Badge count={visitor.counts.unreadConversations} unit="unread conversations" />
                </IconLink>
                <NotificationsPopover
                  unread={visitor.counts.unreadNotifications}
                  notifications={notifications}
                  onOpen={onNotificationsOpen}
                  defaultOpen={notificationsOpen}
                  now={now}
                />
              </span>
              <span className="contents md:hidden">
                <IconLink to="/notifications" icon={Bell} label="Notifications">
                  <Badge count={visitor.counts.unreadNotifications} />
                </IconLink>
              </span>
              <span className="hidden md:contents">
                <Link
                  to="/me"
                  className="inline-flex size-touch items-center justify-center rounded-pill hover:bg-surface-muted"
                >
                  <ProfilePicture name={visitor.user.username} src={visitor.user.profilePictureUrl} size="sm" decorative />
                  <span className="sr-only">My profile</span>
                </Link>
                <IconLink to="/settings" icon={Settings} label="Settings" />
              </span>
              <LogoutButtons onLogout={onLogout} loggingOut={loggingOut} />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
