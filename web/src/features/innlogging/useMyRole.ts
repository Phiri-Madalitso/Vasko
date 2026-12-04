import { useEffect, useState } from 'react';
import { getMyRole } from '../../data/profile';
import type { Role } from '../../domain/profile';

/** undefined = still loading, null = could not be read (treated as a customer, the least access). */
export function useMyRole(): Role | null | undefined {
  const [role, setRole] = useState<Role | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    getMyRole()
      .then((next) => !cancelled && setRole(next))
      .catch(() => !cancelled && setRole(null));
    return () => {
      cancelled = true;
    };
  }, []);

  return role;
}
