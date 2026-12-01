import clsx from 'clsx';
import { Activity, Compass, MessageCircle, Search, User, type LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router';
import { Badge } from '../Badge.tsx';

const TABS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/discover', label: 'Discover', icon: Compass },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/activity', label: 'Activity', icon: Activity },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/me', label: 'Profile', icon: User },
];

export function TabBar({ unreadConversations }: { unreadConversations: number }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-none bottom-none z-30 border-t border-border bg-surface md:hidden">
      <ul className="grid h-tabbar grid-cols-5">
        {TABS.map(({ to, label, icon: Icon }) => (
          <li key={to} className="flex">
            <NavLink
              to={to}
              className={({ isActive }) =>
                clsx(
                  'flex grow flex-col items-center justify-center gap-4xs text-caption font-label',
                  isActive ? 'text-primary' : 'text-text-muted hover:text-text',
                )
              }
            >
              <span className="relative">
                <Icon aria-hidden="true" className="size-icon-lg" />
                {to === '/chat' && <Badge count={unreadConversations} unit="unread conversations" />}
              </span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
