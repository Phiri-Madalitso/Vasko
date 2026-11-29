// The shared contract between the order flow (person A) and home/tracking (person B).
// Mirrors supabase/migrations/*_pilot_init.sql. Change both together.

export const ORDER_STATUSES = [
  'bestilt',
  'sett',
  'pa_vei_til_henting',
  'hentet',
  'levert_renseri',
  'hentet_fra_renseri',
  'pa_vei_til_kunde',
  'levert',
  'avbrutt',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type WashMode = 'bruksanvisning' | 'egendefinert';
export type Temperature = 30 | 40 | 60;
export type Placement = 'dor';

export type WashPreferences =
  | { washMode: 'bruksanvisning' }
  | { washMode: 'egendefinert'; temperature: Temperature; fragranceFree: boolean };

export type TimeSlot = {
  id: string;
  kind: 'henting' | 'levering';
  startsAt: Date;
  endsAt: Date;
};

/** A slot the customer can choose right now (from available_slots). */
export type AvailableSlot = TimeSlot & { spotsLeft: number };

/** Why the database refused an order. The UI shows a calm message for each. */
export type OrderRejection = 'slot_full' | 'already_booked' | 'delivery_too_soon' | 'outside_area' | 'unknown';

export function toOrderRejection(message: string): OrderRejection {
  if (message.includes('slot_full')) return 'slot_full';
  if (message.includes('orders_one_open_per_pickup_slot')) return 'already_booked';
  if (message.includes('delivery_too_soon')) return 'delivery_too_soon';
  if (message.includes('outside_area')) return 'outside_area';
  return 'unknown';
}

/** What the order flow collects before it is sent. */
export type OrderDraft = {
  preferences: WashPreferences | null;
  pickupSlot: TimeSlot | null;
  deliverySlot: TimeSlot | null;
  placement: Placement;
};

export type Order = {
  id: string;
  preferences: WashPreferences;
  pickupSlotId: string;
  deliverySlotId: string;
  placement: Placement;
  status: OrderStatus;
  createdAt: Date;
};

/** The simplified status the customer sees (whiteboard: "forenklet for kunde"). */
export type CustomerStatus = 'bestilt' | 'hentet' | 'vaskes' | 'pa_vei' | 'levert' | 'avbrutt';

/** The five steps shown on "Følg bestillingen". A cancelled order is shown on its own, not as a step. */
export const CUSTOMER_STATUSES: readonly CustomerStatus[] = ['bestilt', 'hentet', 'vaskes', 'pa_vei', 'levert'];

export function toCustomerStatus(status: OrderStatus): CustomerStatus {
  switch (status) {
    case 'bestilt':
    case 'sett':
    case 'pa_vei_til_henting':
      return 'bestilt';
    case 'hentet':
      return 'hentet';
    case 'levert_renseri':
    case 'hentet_fra_renseri':
      return 'vaskes';
    case 'pa_vei_til_kunde':
      return 'pa_vei';
    case 'levert':
      return 'levert';
    case 'avbrutt':
      return 'avbrutt';
  }
}

export const CUSTOMER_STATUS_LABEL: Record<CustomerStatus, string> = {
  bestilt: 'Bestilt',
  hentet: 'Hentet',
  vaskes: 'Vaskes',
  pa_vei: 'På vei til deg',
  levert: 'Levert',
  avbrutt: 'Avbrutt',
};

/** Only these statuses send a push to the customer. */
export function notifiesCustomer(status: OrderStatus): boolean {
  return status === 'pa_vei_til_kunde' || status === 'levert';
}

export function isDraftComplete(draft: OrderDraft): draft is OrderDraft & {
  preferences: WashPreferences;
  pickupSlot: TimeSlot;
  deliverySlot: TimeSlot;
} {
  return (
    draft.preferences !== null &&
    draft.pickupSlot !== null &&
    draft.deliverySlot !== null &&
    draft.deliverySlot.startsAt.getTime() >= draft.pickupSlot.endsAt.getTime()
  );
}

export const EMPTY_DRAFT: OrderDraft = {
  preferences: null,
  pickupSlot: null,
  deliverySlot: null,
  placement: 'dor',
};
