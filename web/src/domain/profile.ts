// The customer's own profile. Address and phone are sensitive (docs/sikkerhet.md): only the
// customer sees their own, and they are never logged or sent in push or SMS.
export type Profile = {
  name: string;
  email: string | null;
  addressLine: string | null;
  postalCode: string | null;
  phone: string | null;
};

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null;
}

function textOrNull(row: Row, key: string): string | null {
  const value = row[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new Error(`Expected string or null in ${key}`);
  return value;
}

export function parseProfile(value: unknown, email: string | null): Profile {
  if (!isRow(value)) throw new Error('Expected profile row');
  const name = value['display_name'];
  if (typeof name !== 'string' || name.length === 0) throw new Error('Expected display_name');
  return {
    name,
    email,
    addressLine: textOrNull(value, 'address_line'),
    postalCode: textOrNull(value, 'postal_code'),
    phone: textOrNull(value, 'phone'),
  };
}

/** "KN" for "Kari Nordmann", shown in the round avatar. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** "Storgata 1, 4610" from an address row, or null when no street is set. */
export function formatAddress(value: unknown): string | null {
  if (!isRow(value)) throw new Error('Expected address row');
  const line = textOrNull(value, 'address_line');
  if (!line) return null;
  const postal = textOrNull(value, 'postal_code');
  return postal ? `${line}, ${postal}` : line;
}

export type Role = 'kunde' | 'sjafor' | 'admin';

export function parseRole(value: unknown): Role {
  if (!isRow(value)) throw new Error('Expected profile row');
  const role = value['role'];
  if (role === 'kunde' || role === 'sjafor' || role === 'admin') return role;
  throw new Error('Invalid role');
}

/** In the pilot the founders are both admin and driver, so admins use the driver screens too. */
export function canDrive(role: Role): boolean {
  return role === 'sjafor' || role === 'admin';
}
