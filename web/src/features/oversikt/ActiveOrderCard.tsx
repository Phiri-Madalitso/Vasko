import { Link } from 'react-router';
import { CUSTOMER_STATUSES, CUSTOMER_STATUS_LABEL, toCustomerStatus } from '../../domain/order';
import type { Order, TimeSlot } from '../../domain/order';
import { formatSlot } from '../../domain/format';
import { stepNumber } from './overview';

type Props = { order: Order; deliverySlot: TimeSlot | null };

export function ActiveOrderCard({ order, deliverySlot }: Props) {
  const step = stepNumber(order.status) ?? 1;
  const label = CUSTOMER_STATUS_LABEL[toCustomerStatus(order.status)];
  const delivery = deliverySlot ? formatSlot(deliverySlot) : null;

  return (
    <Link
      to={`/ordre/${order.id}`}
      className="active-order"
      aria-label={`Aktiv bestilling: ${label}, steg ${step} av ${CUSTOMER_STATUSES.length}.${delivery ? ` Levering ${delivery}.` : ''} Følg bestillingen.`}
    >
      <div className="active-order__top">
        <span className="active-order__kicker">Aktiv bestilling</span>
        <span>
          Steg {step} av {CUSTOMER_STATUSES.length}
        </span>
      </div>
      <p className="active-order__status">{label}</p>
      <div className="active-order__progress" aria-hidden="true">
        {CUSTOMER_STATUSES.map((s, i) => (
          <span key={s} data-state={i + 1 < step ? 'done' : i + 1 === step ? 'current' : 'todo'} />
        ))}
      </div>
      <div className="active-order__bottom">
        {delivery && (
          <div>
            <p className="active-order__caption">Levering</p>
            <p className="active-order__when">{delivery}</p>
          </div>
        )}
        <span className="active-order__follow">
          Følg <span aria-hidden="true">→</span>
        </span>
      </div>
    </Link>
  );
}
