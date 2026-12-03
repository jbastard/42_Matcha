import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import type { GateState } from './Access.tsx';
import { SessionProvider, useSession } from './session.tsx';
import { Button } from './ui/Button.tsx';
import { Toast } from './ui/Toast.tsx';
import { AppShell } from './ui/shell/AppShell.tsx';

function Shell() {
  const { state, signOut, reload } = useSession();
  const [loggingOut, setLoggingOut] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  if (state.status === 'loading') return null;
  if (state.status === 'error') {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-content flex-col items-start justify-center gap-sm px-sm">
        <h1 className="text-title">Matcha is unreachable</h1>
        <p className="text-text-muted">Check your connection and try again.</p>
        <Button onClick={reload}>Try again</Button>
      </main>
    );
  }

  async function logOut() {
    setLoggingOut(true);
    await signOut();
    setLoggingOut(false);
    void navigate('/login', { replace: true });
  }

  return (
    <AppShell
      visitor={state.visitor}
      onLogout={() => void logOut()}
      loggingOut={loggingOut}
      onboardingGate={state.visitor.state === 'incomplete' && location.pathname === '/onboarding' && (location.state as GateState | null)?.gate === true}
      toasts={state.accountDeleted && <Toast defaultOpen title="Your account has been deleted." description="Your username and email are free again." />}
    >
      <Outlet />
    </AppShell>
  );
}

export function AppLayout() {
  return (
    <SessionProvider>
      <Shell />
    </SessionProvider>
  );
}
