import { Navigate } from 'react-router';
import { canDrive } from '../../domain/profile';
import { HomeScreen } from '../oversikt/HomeScreen';
import { useMyRole } from './useMyRole';

/** The start page: admins to the overview, drivers to today's route, customers to their home screen. */
export function RoleHome() {
  const role = useMyRole();
  if (role === undefined) return null;
  if (role === 'admin') return <Navigate to="/admin" replace />;
  if (role !== null && canDrive(role)) return <Navigate to="/sjafor" replace />;
  return <HomeScreen />;
}
