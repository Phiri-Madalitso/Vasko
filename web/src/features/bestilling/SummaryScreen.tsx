import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Icon } from '../../components/Icon';
import { isDraftComplete } from '../../domain/order';
import type { WashPreferences } from '../../domain/order';
import { formatSlot } from '../../domain/format';
import { getMyAddress } from '../../data/profile';
import { listMyOrders } from '../../data/orders';
import { useOrderDraft } from './orderDraft';
import './bestilling.css';

function washLabel(preferences: WashPreferences | null): string {
  if (!preferences) return '–';
  if (preferences.washMode === 'bruksanvisning') return 'Hverdagsklær · følg bruksanvisningen';
  const parts = [`${preferences.temperature} °C`];
  if (preferences.fragranceFree) parts.push('parfymefritt');
  return `Hverdagsklær · ${parts.join(' · ')}`;
}

// Oppgave A4: vis vask, henting, levering og plassering, med "Endre"-lenker tilbake til hvert steg.
export function SummaryScreen() {
  const navigate = useNavigate();
  const { draft } = useOrderDraft();
  const { preferences, pickupSlot, deliverySlot } = draft;
  const [address, setAddress] = useState<string | null>(null);
  const [firstOrder, setFirstOrder] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Both are extras on this screen; the order works without them, so failures are ignored.
    getMyAddress()
      .then((a) => !cancelled && setAddress(a))
      .catch(() => undefined);
    listMyOrders()
      .then((orders) => !cancelled && setFirstOrder(orders.length === 0))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const rows: { label: string; value: string; edit?: string }[] = [
    { label: 'Vask', value: washLabel(preferences), edit: '/bestill' },
    { label: 'Henting', value: pickupSlot ? formatSlot(pickupSlot) : '–', edit: '/bestill/tid' },
    { label: 'Levering', value: deliverySlot ? formatSlot(deliverySlot) : '–', edit: '/bestill/tid' },
    { label: 'Posen står', value: 'Ved døra', edit: '/bestill/plassering' },
    ...(address ? [{ label: 'Adresse', value: address }] : []),
  ];

  return (
    <Screen
      title="Klar til å bestille"
      subtitle="Se over, så er du ferdig."
      back="/bestill/plassering"
      headerEnd="Steg 4 av 4"
      progress={{ step: 4, total: 4 }}
      action={
        <PrimaryButton disabled={!isDraftComplete(draft)} onClick={() => navigate('/bestill/sender')}>
          Bestill henting
        </PrimaryButton>
      }
    >
      <div className="card summary">
        {rows.map((row) => (
          <div key={row.label} className="summary-row">
            <div className="summary-row__text">
              <p className="muted">{row.label}</p>
              <p className="summary-row__value">{row.value}</p>
            </div>
            {row.edit && (
              <Link to={row.edit} className="link" aria-label={`Endre ${row.label.toLowerCase()}`}>
                Endre
              </Link>
            )}
          </div>
        ))}
      </div>

      {firstOrder && (
        <div className="gift">
          <span className="gift__icon">
            <Icon name="gift" size={24} />
          </span>
          <div>
            <h2>Første pose er på oss</h2>
            <p>En takk for at du er med i piloten.</p>
          </div>
        </div>
      )}

      <div className="info-box">
        <Icon name="shield" size={22} />
        <p style={{ fontSize: '0.875rem', lineHeight: 1.4 }}>Tøyet ditt vaskes for seg, aldri sammen med andres.</p>
      </div>
    </Screen>
  );
}
