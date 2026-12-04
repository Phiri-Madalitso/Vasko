import { CUSTOMER_STATUSES, CUSTOMER_STATUS_LABEL, toCustomerStatus } from '../../domain/order';
import type { CustomerStatus, Order, OrderStatus } from '../../domain/order';

export type StepState = 'done' | 'current' | 'todo';

export type TrackingStep = {
  status: CustomerStatus;
  label: string;
  state: StepState;
  notifies: boolean;
};

// Matches notifiesCustomer(): the customer is only pushed when the clothes are on the way and delivered.
const NOTIFYING_STEPS: readonly CustomerStatus[] = ['pa_vei', 'levert'];

function isOpen(order: Order): boolean {
  return order.status !== 'levert' && order.status !== 'avbrutt';
}

/** The order the home screen shows: the newest one that is not delivered or cancelled. */
export function pickActiveOrder(orders: readonly Order[]): Order | null {
  return [...orders].filter(isOpen).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null;
}

/** "Steg x av 5". Null for a cancelled order, which is not one of the steps. */
export function stepNumber(status: OrderStatus): number | null {
  const index = CUSTOMER_STATUSES.indexOf(toCustomerStatus(status));
  return index === -1 ? null : index + 1;
}

export function trackingSteps(status: OrderStatus): TrackingStep[] {
  const current = CUSTOMER_STATUSES.indexOf(toCustomerStatus(status));
  const delivered = status === 'levert';
  return CUSTOMER_STATUSES.map((step, index) => ({
    status: step,
    label: CUSTOMER_STATUS_LABEL[step],
    state: delivered || index < current ? 'done' : index === current ? 'current' : 'todo',
    notifies: NOTIFYING_STEPS.includes(step),
  }));
}
