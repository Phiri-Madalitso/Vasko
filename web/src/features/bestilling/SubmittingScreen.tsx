import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { createOrder } from '../../data/orders';
import { OrderRejectedError } from '../../data/orders';
import { isDraftComplete } from '../../domain/order';
import { useOrderDraft } from './orderDraft';
import { rejectionMessage, redirectForRejection } from './submitting';
import './bestilling.css';

// Oppgave A5 (lasteside): send ordren, og gå videre til "Følg bestillingen" (person B sin skjerm).
// Lasteteksten skal få en skeleton når A5 bygges. Ved OrderRejectedError med reason 'slot_full'
// (noen tok siste plass): send kunden tilbake til /bestill/tid med en rolig forklaring.
export function SubmittingScreen() {
  const navigate = useNavigate();
  const { draft, reset } = useOrderDraft();
  const [rejection, setRejection] = useState<{ message: string; redirect: string | null } | null>(null);
  const [startedComplete] = useState(() => isDraftComplete(draft));
  const sent = useRef(false);

  useEffect(() => {
    // React StrictMode runs effects twice in dev; never create the order twice.
    if (sent.current || !isDraftComplete(draft)) return;
    sent.current = true;
    createOrder(draft)
      .then((id) => {
        reset();
        navigate(`/ordre/${id}`, { replace: true });
      })
      .catch((err: unknown) => {
        const reason = err instanceof OrderRejectedError ? err.reason : 'unknown';
        const redirect = redirectForRejection(reason);
        if (redirect) {
          // Pass the reason code, not the message text — ChooseTimeScreen maps it to Norwegian.
          navigate(redirect, { state: { rejectionReason: reason }, replace: true });
        } else {
          setRejection({ message: rejectionMessage(reason), redirect: null });
        }
      });
  }, [draft, navigate, reset]);

  if (!startedComplete) return <Navigate to="/bestill" replace />;

  if (rejection) {
    return (
      <Screen
        title="Bestillingen ble ikke sendt"
        action={<PrimaryButton onClick={() => navigate('/bestill/oppsummering')}>Prøv igjen</PrimaryButton>}
      >
        <p className="error" role="alert">
          {rejection.message}
        </p>
      </Screen>
    );
  }

  return (
    <Screen title="Vi tar imot bestillingen">
      <div className="submitting-skeleton">
        <div className="skeleton skeleton--title" />
        <div className="skeleton skeleton--text" />
        <div className="skeleton skeleton--text-short" />
      </div>
    </Screen>
  );
}
