import { Navigate, Outlet, useLocation } from 'react-router';
import { useMe } from '@/api/auth';
import { PageSpinner } from '@/components/ui/misc';

/** Guards private routes; guests go to /login and come back via ?next=. */
export function RequireAuth() {
  const { data: me, isPending } = useMe();
  const location = useLocation();

  if (isPending) return <PageSpinner />;
  if (!me) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <Outlet />;
}
