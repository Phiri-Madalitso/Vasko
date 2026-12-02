import type { DriverStop, DriverTask } from '../../domain/driver';
import { taskOf } from '../../domain/driver';
import type { OrderStatus } from '../../domain/order';

const hhmm = new Intl.DateTimeFormat('no', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Oslo',
  hour12: false,
});

export function windowText(stop: DriverStop): string {
  const task: DriverTask = taskOf(stop.status);
  const start = task === 'Levering' || task === 'Ferdig' ? stop.deliveryStartsAt : stop.pickupStartsAt;
  const end = task === 'Levering' || task === 'Ferdig' ? stop.deliveryEndsAt : stop.pickupEndsAt;
  return hhmm.format(start) + '–' + hhmm.format(end);
}

export function navHref(stop: DriverStop): string {
  if (stop.lat !== null && stop.lng !== null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${stop.lat},${stop.lng}`;
  }
  const q = encodeURIComponent(`${stop.addressLine}, ${stop.postalCode} Norge`);
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export function telHref(stop: DriverStop): string | null {
  if (!stop.phone) return null;
  return `tel:${stop.phone.replace(/\s/g, '')}`;
}

export function dateText(d: Date): string {
  return d.toLocaleDateString('no', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Mercator projection: returns [pixelX, pixelY] in global tile-pixel coordinates. */
export function project(lat: number, lng: number, z: number): [number, number] {
  const n = Math.pow(2, z);
  const tileX = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const tileY = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return [tileX * 256, tileY * 256];
}

export const DRIVER_STATUS_LABEL: Partial<Record<OrderStatus, string>> = {
  bestilt: 'Ny ordre',
  sett: 'Sett',
  pa_vei_til_henting: 'På vei',
  hentet: 'Hentet',
  levert_renseri: 'Levert renseri',
  hentet_fra_renseri: 'Hentet fra rens',
  pa_vei_til_kunde: 'På vei til kunde',
  levert: 'Levert',
};
