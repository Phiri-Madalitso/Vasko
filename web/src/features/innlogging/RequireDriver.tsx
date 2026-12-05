import { Navigate, Outlet } from 'react-router';
import { canDrive } from '../../domain/profile';
import { useMyRole } from './useMyRole';

/** Driver screens for drivers and admins. Only routing: the database decides what each role may read. */
export function RequireDriver() {
  const role = useMyRole();
  if (role === undefined) return null;
  if (role === null || !canDrive(role)) return <Navigate to="/" replace />;
  return <Outlet />;
}
