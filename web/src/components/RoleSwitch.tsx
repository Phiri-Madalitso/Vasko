import { Link } from 'react-router';

type Props = { current: 'admin' | 'sjafor' };

/** For admins only: in the pilot the founders are both admin and driver, one tap between the two. */
export function RoleSwitch({ current }: Props) {
  return (
    <nav className="role-switch" aria-label="Bytt visning">
      <Link to="/admin" aria-current={current === 'admin' ? 'page' : undefined}>
        Admin
      </Link>
      <Link to="/sjafor" aria-current={current === 'sjafor' ? 'page' : undefined}>
        Sjåfør
      </Link>
    </nav>
  );
}
