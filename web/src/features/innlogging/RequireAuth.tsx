import { Navigate, Outlet } from 'react-router';
import { useSession } from './useSession';

export function RequireAuth() {
  const session = useSession();
  if (session === undefined) return null;
  if (session === null) return <Navigate to="/logg-inn" replace />;
  return <Outlet />;
}
