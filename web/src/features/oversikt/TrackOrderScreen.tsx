import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Screen } from '../../components/Screen';
import { getMyOrder, getSlots, isOrderId, subscribeToOrder } from '../../data/orders';
import type { Order, TimeSlot } from '../../domain/order';
import { formatSlot } from '../../domain/format';
import { trackingSteps } from './overview';
import { OverviewSkeleton } from './OverviewSkeleton';
import './oversikt.css';

type State =
  | { kind: 'loading' }
  | { kind: 'not-found' }
  | { kind: 'ready'; order: Order; pickup: TimeSlot | null; delivery: TimeSlot | null };

// Oppgave B3: "Følg bestillingen". Push-tillatelsen (B4) kommer her senere.
export function TrackOrderScreen() {
  const { id } = useParams();
  const validId = id !== undefined && isOrderId(id) ? id : null;
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    if (validId === null) return;
    let cancelled = false;
    const load = async (): Promise<State> => {
      const order = await getMyOrder(validId);
      const slots = await getSlots([order.pickupSlotId, order.deliverySlotId]);
      const find = (slotId: string) => slots.find((s) => s.id === slotId) ?? null;
      return { kind: 'ready', order, pickup: find(order.pickupSlotId), delivery: find(order.deliverySlotId) };
    };
    load()
      .then((next) => !cancelled && setState(next))
      // Someone else's order gives no row (getMyOrder filters on the caller), so "not found" covers both
      // cases without revealing which.
      .catch(() => !cancelled && setState({ kind: 'not-found' }));
    const unsubscribe = subscribeToOrder(validId, (order) => {
      if (!cancelled) setState((prev) => (prev.kind === 'ready' ? { ...prev, order } : prev));
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [validId]);

  if (validId === null || state.kind === 'not-found') {
    return (
      <Screen title="Følg bestillingen" back="/" backLabel="Hjem">
        <p className="error" role="alert">
          Vi fant ikke bestillingen.
        </p>
      </Screen>
    );
  }

  if (state.kind === 'loading') {
    return (
      <Screen title="Følg bestillingen" back="/" backLabel="Hjem">
        <OverviewSkeleton />
      </Screen>
    );
  }

  const { order, pickup, delivery } = state;

  if (order.status === 'avbrutt') {
    return (
      <Screen title="Bestillingen er avbrutt" back="/" backLabel="Hjem">
        <p className="muted overview-lead">Denne bestillingen blir ikke hentet.</p>
      </Screen>
    );
  }

  const delivered = order.status === 'levert';

  return (
    <Screen title={delivered ? 'Levert' : 'Følg bestillingen'} back="/" backLabel="Hjem">
      {delivered ? (
        <p className="muted overview-lead">Vasko-boksen står ved døra. Rent, strøkent og brettet.</p>
      ) : (
        <div className="muted overview-lead">
          {pickup && <p>Henting {formatSlot(pickup)}</p>}
          {delivery && <p>Levering {formatSlot(delivery)}</p>}
        </div>
      )}
      <ol className="tracking-steps" aria-live="polite">
        {trackingSteps(order.status).map((step) => (
          <li key={step.status} data-state={step.state} aria-current={step.state === 'current' ? 'step' : undefined}>
            <span className="tracking-steps__dot" aria-hidden="true" />
            <span className="tracking-steps__label">
              {step.label}
              {step.state === 'current' && <span className="tracking-steps__now">Nå</span>}
            </span>
          </li>
        ))}
      </ol>
    </Screen>
  );
}
