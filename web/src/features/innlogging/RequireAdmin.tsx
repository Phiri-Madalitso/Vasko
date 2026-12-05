import { Navigate, Outlet } from 'react-router';
import { useMyRole } from './useMyRole';

/** Admin screens. Only routing: every admin function and policy in the database checks the role too. */
export function RequireAdmin() {
  const role = useMyRole();
  if (role === undefined) return null;
  if (role !== 'admin') return <Navigate to="/" replace />;
  return <Outlet />;
}
