import { describe, expect, it } from 'vitest';
import { canDrive, formatAddress, initials, parseProfile, parseRole } from './profile';

describe('parseProfile', () => {
  it('reads the customer profile row', () => {
    const profile = parseProfile(
      { display_name: 'Kari Nordmann', address_line: 'Storgata 1', postal_code: '4610', phone: '+47 400 00 000' },
      'kari@example.no',
    );
    expect(profile).toEqual({
      name: 'Kari Nordmann',
      email: 'kari@example.no',
      addressLine: 'Storgata 1',
      postalCode: '4610',
      phone: '+47 400 00 000',
    });
  });

  it('allows missing address and phone', () => {
    const profile = parseProfile({ display_name: 'Kari', address_line: null, postal_code: null, phone: null }, null);
    expect(profile.addressLine).toBeNull();
    expect(profile.email).toBeNull();
  });

  it('rejects a row without a name', () => {
    expect(() => parseProfile({ address_line: null }, null)).toThrow();
  });
});

describe('initials', () => {
  it('uses the first letter of the first and last name', () => {
    expect(initials('Kari Nordmann')).toBe('KN');
  });

  it('uses one letter for a single name', () => {
    expect(initials('kari')).toBe('K');
  });
});

describe('formatAddress', () => {
  it('joins street and postal code', () => {
    expect(formatAddress({ address_line: 'Storgata 1', postal_code: '4610' })).toBe('Storgata 1, 4610');
  });

  it('is null when no street is set', () => {
    expect(formatAddress({ address_line: null, postal_code: '4610' })).toBeNull();
  });
});

describe('parseRole', () => {
  it('accepts the three roles', () => {
    expect(parseRole({ role: 'kunde' })).toBe('kunde');
    expect(parseRole({ role: 'sjafor' })).toBe('sjafor');
    expect(parseRole({ role: 'admin' })).toBe('admin');
  });

  it('rejects anything else', () => {
    expect(() => parseRole({ role: 'superuser' })).toThrow();
    expect(() => parseRole(null)).toThrow();
  });
});

describe('canDrive', () => {
  it('lets drivers and admins use the driver screens, since the founders do both in the pilot', () => {
    expect(canDrive('sjafor')).toBe(true);
    expect(canDrive('admin')).toBe(true);
    expect(canDrive('kunde')).toBe(false);
  });
});
