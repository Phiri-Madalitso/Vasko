import { describe, expect, it } from 'vitest';
import { rejectionMessage, redirectForRejection } from './submitting';

describe('rejectionMessage', () => {
  it('slot_full — rolig tekst og tilbake til tid', () => {
    expect(rejectionMessage('slot_full')).toContain('Noen andre');
  });

  it('already_booked — har allerede en aktiv bestilling', () => {
    expect(rejectionMessage('already_booked')).toContain('allerede');
  });

  it('delivery_too_soon — leveringen er for tidlig', () => {
    expect(rejectionMessage('delivery_too_soon')).toContain('leveringstid');
  });

  it('outside_area — adressen er utenfor pilotområdet', () => {
    expect(rejectionMessage('outside_area')).toContain('henter ikke');
  });

  it('unknown — generisk prøv igjen', () => {
    expect(rejectionMessage('unknown')).toBeTruthy();
  });
});

describe('redirectForRejection', () => {
  it('sender slot_full og already_booked tilbake til tidsvalget', () => {
    expect(redirectForRejection('slot_full')).toBe('/bestill/tid');
    expect(redirectForRejection('already_booked')).toBe('/bestill/tid');
  });

  it('sender delivery_too_soon tilbake til tidsvalget', () => {
    expect(redirectForRejection('delivery_too_soon')).toBe('/bestill/tid');
  });

  it('outside_area og unknown blir på lastesiden (viser feilmelding der)', () => {
    expect(redirectForRejection('outside_area')).toBeNull();
    expect(redirectForRejection('unknown')).toBeNull();
  });
});
