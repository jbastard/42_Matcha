import { Outlet } from 'react-router';
import { AppShell } from './ui/shell/AppShell.tsx';

export function PublicLayout() {
  return (
    <AppShell visitor={{ state: 'logged-out' }} onLogout={() => undefined}>
      <Outlet />
    </AppShell>
  );
}
