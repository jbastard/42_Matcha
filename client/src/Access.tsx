import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { safeReturnPath } from '@matcha/shared/return-path.ts';
import { useSession } from './session.tsx';
import { homeOf } from './ui/shell/visitor.ts';

export const RETURN_PARAM = 'return';

export type Access = 'public' | 'auth' | 'complete' | 'any';

export type GateState = { gate: true };

export function Guard({ access }: { access: Access }) {
  const { state } = useSession();
  const location = useLocation();
  const [params] = useSearchParams();

  if (state.status !== 'ready') return null;
  const { visitor, signedOut, accountDeleted } = state;
  const loggedIn = visitor.state !== 'logged-out';

  if (access === 'public' && loggedIn) {
    const returnTo = params.get(RETURN_PARAM);
    return <Navigate to={returnTo === null ? homeOf(visitor) : safeReturnPath(returnTo)} replace />;
  }
  if ((access === 'auth' || access === 'complete') && !loggedIn) {
    const target = accountDeleted ? '/' : signedOut ? '/login' : `/login?${RETURN_PARAM}=${encodeURIComponent(location.pathname + location.search)}`;
    return <Navigate to={target} replace />;
  }
  if (access === 'complete' && visitor.state === 'incomplete') {
    return <Navigate to="/onboarding" replace state={{ gate: true } satisfies GateState} />;
  }
  return <Outlet />;
}
