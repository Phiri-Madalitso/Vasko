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
      <Screen nav="hjem">
        <OverviewSkeleton />
      </Screen>
    );
  }

  if (state.kind === 'error') {
    return (
      <Screen
        title="Din bestilling"
        nav="hjem"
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
      <Screen nav="hjem" action={orderButton}>
        <HeroImage />
        <div className="overview-empty">
          <h1>Tid til det som betyr noe</h1>
          <div className="divider" aria-hidden="true" />
          <p className="overview-lead">Du har ingen aktive bestillinger. Bestill henting, så tar vi oss av resten.</p>
        </div>
      </Screen>
    );
  }

  return (
    <Screen nav="hjem" action={orderButton}>
      <h1 className="visually-hidden">Din bestilling</h1>
      <ActiveOrderCard order={state.order} deliverySlot={state.deliverySlot} />
      <article className="card welcome-post">
        <p className="welcome-post__head">
          <span className="welcome-post__avatar" aria-hidden="true">
            V
          </span>
          <b>Vasko-teamet</b>
        </p>
        <HeroImage />
        <p>Velkommen til piloten! Sett posen ved døra, så tar vi resten.</p>
      </article>
    </Screen>
  );
}

function HeroImage() {
  return <img className="hero" src="/hero.jpg" alt="Vasko-boks med nyvasket, brettet tøy ved inngangsdøra" />;
}
