import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { getSlots, listMyOrders } from '../../data/orders';
import type { Order, TimeSlot } from '../../domain/order';
import { pickActiveOrder } from './overview';
import { ActiveOrderCard } from './ActiveOrderCard';
import { OverviewSkeleton } from './OverviewSkeleton';
import './oversikt.css';

type State =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'empty' }
  | { kind: 'active'; order: Order; deliverySlot: TimeSlot | null };

// Oppgave B2 (docs/pilot-oppgaver.md): aktiv ordre med forenklet status, eller en rolig tomtilstand.
export function HomeScreen() {
  const navigate = useNavigate();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<State> => {
      const order = pickActiveOrder(await listMyOrders());
      if (!order) return { kind: 'empty' };
      const [deliverySlot] = await getSlots([order.deliverySlotId]);
      return { kind: 'active', order, deliverySlot: deliverySlot ?? null };
    };
    load()
      .then((next) => !cancelled && setState(next))
      .catch(() => !cancelled && setState({ kind: 'error' }));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const orderButton = <PrimaryButton onClick={() => navigate('/bestill')}>Bestill henting</PrimaryButton>;

  if (state.kind === 'loading') {
    return (
      <Screen title="Din bestilling">
        <OverviewSkeleton />
      </Screen>
    );
  }

  if (state.kind === 'error') {
    return (
      <Screen
        title="Din bestilling"
        action={<PrimaryButton onClick={() => { setState({ kind: 'loading' }); setAttempt((a) => a + 1); }}>Prøv igjen</PrimaryButton>}
      >
        <p className="error" role="alert">
          Vi fikk ikke vist bestillingen din akkurat nå. Prøv igjen om et øyeblikk.
        </p>
      </Screen>
    );
  }

  if (state.kind === 'empty') {
    return (
      <Screen title="Tid til det som betyr noe" action={orderButton}>
        <div className="overview-divider" aria-hidden="true" />
        <p className="muted overview-lead">Du har ingen aktive bestillinger. Bestill henting, så tar vi oss av resten.</p>
      </Screen>
    );
  }

  return (
    <Screen title="Din bestilling" action={orderButton}>
      <ActiveOrderCard order={state.order} deliverySlot={state.deliverySlot} />
    </Screen>
  );
}
