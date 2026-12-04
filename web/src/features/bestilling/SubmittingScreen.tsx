import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Icon } from '../../components/Icon';
import { createOrder } from '../../data/orders';
import { OrderRejectedError } from '../../data/orders';
import { isDraftComplete } from '../../domain/order';
import { useOrderDraft } from './orderDraft';
import { rejectionMessage, redirectForRejection } from './submitting';
import './bestilling.css';

// Oppgave A5 (lasteside): send ordren én gang og gå til hjemsiden. Ved 'slot_full' og lignende
// går kunden tilbake til tidsvalget med en rolig forklaring.
export function SubmittingScreen() {
  const navigate = useNavigate();
  const { draft, reset } = useOrderDraft();
  const [failure, setFailure] = useState<string | null>(null);
  const [startedComplete] = useState(() => isDraftComplete(draft));
  const [attempt, setAttempt] = useState(0);
  const sent = useRef(false);

  useEffect(() => {
    // React StrictMode runs effects twice in dev; never create the order twice.
    if (sent.current || !isDraftComplete(draft)) return;
    sent.current = true;
    createOrder(draft)
      .then(() => {
        reset();
        navigate('/', { replace: true });
      })
      .catch((err: unknown) => {
        const reason = err instanceof OrderRejectedError ? err.reason : 'unknown';
        const redirect = redirectForRejection(reason);
        if (redirect) {
          // Pass the reason code, not the message text — ChooseTimeScreen maps it to Norwegian.
          navigate(redirect, { state: { rejectionReason: reason }, replace: true });
        } else {
          setFailure(rejectionMessage(reason));
        }
      });
  }, [draft, navigate, reset, attempt]);

  if (!startedComplete) return <Navigate to="/bestill" replace />;

  if (failure) {
    return (
      <Screen
        back="/bestill/oppsummering"
        centered
        action={
          <>
            <PrimaryButton
              onClick={() => {
                sent.current = false;
                setFailure(null);
                setAttempt((a) => a + 1);
              }}
            >
              Prøv igjen
            </PrimaryButton>
            <button type="button" className="button-secondary" onClick={() => navigate('/bestill/oppsummering')}>
              Tilbake til oppsummeringen
            </button>
          </>
        }
      >
        <div className="sending" role="alert">
          <span className="failed__icon">
            <Icon name="alert" size={34} />
          </span>
          <h1>Bestillingen ble ikke sendt</h1>
          <p className="screen__subtitle">{failure} Ingenting er bestilt ennå, og valgene dine er tatt vare på.</p>
        </div>
      </Screen>
    );
  }

  return (
    <Screen headerEnd="" centered>
      <div className="sending" role="status" aria-live="polite">
        <Icon name="bag" size={96} />
        <h1>Vi sender bestillingen</h1>
        <p className="screen__subtitle">Det tar bare noen sekunder.</p>
        <div className="sending__bar" aria-hidden="true">
          <span />
        </div>
      </div>
      <div className="sending__preview" aria-hidden="true">
        <div className="skeleton" style={{ width: '34%', height: 10 }} />
        <div className="skeleton" style={{ width: '70%', height: 18 }} />
        <div className="skeleton" style={{ width: '52%', height: 12 }} />
      </div>
    </Screen>
  );
}
