import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { listAvailableSlots } from '../../data/orders';
import { formatSlot } from '../../domain/format';
import type { AvailableSlot } from '../../domain/order';
import { useOrderDraft } from './orderDraft';
import { rejectionMessage } from './submitting';
import './bestilling.css';

// Oppgave A2: vis tidslukene som bokser. Først listAvailableSlots('henting'), deretter
// listAvailableSlots('levering', pickupSlot.id). Databasen skjuler fulle luker, andre områder og
// leveringer før behandlingstiden er over, så her trengs ingen egen filtrering.
// Lagre med update({ pickupSlot, deliverySlot }). Bruk formatSlot() for teksten.
export function ChooseTimeScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const rawReason = (location.state as { rejectionReason?: string } | null)?.rejectionReason;
  // Validate that the reason is a known code before looking up the message.
  const redirectMessage =
    rawReason === 'slot_full' || rawReason === 'already_booked' || rawReason === 'delivery_too_soon'
      ? rejectionMessage(rawReason)
      : null;
  const { draft, update } = useOrderDraft();
  const { pickupSlot, deliverySlot } = draft;

  const [pickupSlots, setPickupSlots] = useState<AvailableSlot[] | null>(null);
  const [loadedDelivery, setLoadedDelivery] = useState<{ forPickupId: string; slots: AvailableSlot[] } | null>(null);
  const [error, setError] = useState(false);

  // Delivery slots are only valid when they match the current pickup selection.
  // Deriving here avoids a synchronous setState in an effect.
  const deliverySlots =
    loadedDelivery !== null && loadedDelivery.forPickupId === pickupSlot?.id ? loadedDelivery.slots : null;

  useEffect(() => {
    let cancelled = false;
    listAvailableSlots('henting')
      .then((slots) => { if (!cancelled) { setPickupSlots(slots); setError(false); } })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, []);

  // Primitive dep avoids the exhaustive-deps warning and re-fetches only when the id changes.
  const pickupSlotId = pickupSlot?.id ?? null;
  useEffect(() => {
    if (!pickupSlotId) return;
    let cancelled = false;
    listAvailableSlots('levering', pickupSlotId)
      .then((slots) => {
        if (!cancelled) {
          setLoadedDelivery({ forPickupId: pickupSlotId, slots });
          setError(false);
        }
      })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [pickupSlotId]);

  return (
    <Screen
      title="Når passer det?"
      back="/bestill"
      action={
        <PrimaryButton
          disabled={pickupSlot === null || deliverySlot === null}
          onClick={() => navigate('/bestill/plassering')}
        >
          Neste
        </PrimaryButton>
      }
    >
      {redirectMessage && (
        <p className="error" role="alert">
          {redirectMessage}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          Noe gikk galt. Prøv igjen om et øyeblikk.
        </p>
      )}

      <div className="slot-section">
        <h2>Henting</h2>
        <SlotList
          slots={pickupSlots}
          selected={pickupSlot?.id ?? null}
          onSelect={(slot) => update({ pickupSlot: slot, deliverySlot: null })}
        />
      </div>

      {pickupSlot && (
        <div className="slot-section">
          <h2>Levering</h2>
          <SlotList
            slots={deliverySlots}
            selected={deliverySlot?.id ?? null}
            onSelect={(slot) => update({ deliverySlot: slot })}
          />
        </div>
      )}
    </Screen>
  );
}

type SlotListProps = {
  slots: AvailableSlot[] | null;
  selected: string | null;
  onSelect: (slot: AvailableSlot) => void;
};

function SlotList({ slots, selected, onSelect }: SlotListProps) {
  if (slots === null) {
    return (
      <div className="slot-list">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton skeleton--line" />
        ))}
      </div>
    );
  }

  if (slots.length === 0) {
    return <p className="slot-empty">Ingen ledige tider akkurat nå. Vi åpner nye luker jevnlig.</p>;
  }

  return (
    <div className="slot-list" role="radiogroup">
      {slots.map((slot) => (
        <button
          key={slot.id}
          role="radio"
          aria-checked={slot.id === selected}
          className="slot-card"
          onClick={() => onSelect(slot)}
        >
          {formatSlot(slot)}
        </button>
      ))}
    </div>
  );
}
