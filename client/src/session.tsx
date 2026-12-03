import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { SessionResponse } from '@matcha/shared/api/session.ts';
import { api } from './api.ts';
import type { Visitor } from './ui/shell/visitor.ts';

type SessionState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; visitor: Visitor; signedOut: boolean; accountDeleted: boolean };

type SessionContextValue = {
  state: SessionState;
  signIn: (session: SessionResponse) => void;
  signOut: () => Promise<void>;
  dropDeletedAccount: () => void;
  reload: () => void;
  refresh: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

function visitorOf(session: SessionResponse): Visitor {
  if (session.user === null) return { state: 'logged-out' };
  return session.profileComplete
    ? { state: 'complete', user: session.user, counts: session.counts }
    : { state: 'incomplete', user: session.user };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const queryClient = useQueryClient();

  useEffect(() => {
    let current = true;
    api('GET /api/session')
      .then((session) => {
        if (current) setState({ status: 'ready', visitor: visitorOf(session), signedOut: false, accountDeleted: false });
      })
      .catch(() => {
        if (current) setState({ status: 'error' });
      });
    return () => {
      current = false;
    };
  }, [attempt]);

  const signIn = useCallback(
    (session: SessionResponse) => {
      queryClient.clear();
      setState({ status: 'ready', visitor: visitorOf(session), signedOut: false, accountDeleted: false });
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    await api('POST /api/auth/logout').catch(() => undefined);
    queryClient.clear();
    setState({ status: 'ready', visitor: { state: 'logged-out' }, signedOut: true, accountDeleted: false });
  }, [queryClient]);

  const dropDeletedAccount = useCallback(() => {
    queryClient.clear();
    setState({ status: 'ready', visitor: { state: 'logged-out' }, signedOut: true, accountDeleted: true });
  }, [queryClient]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  }, []);

  const refresh = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  const value = useMemo(() => ({ state, signIn, signOut, dropDeletedAccount, reload, refresh }), [state, signIn, signOut, dropDeletedAccount, reload, refresh]);
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (value === null) throw new Error('useSession needs a SessionProvider');
  return value;
}
