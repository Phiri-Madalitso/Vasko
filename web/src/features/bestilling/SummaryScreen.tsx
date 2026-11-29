import { Link, useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { isDraftComplete } from '../../domain/order';
import { formatSlot } from '../../domain/format';
import { useOrderDraft } from './orderDraft';
import './bestilling.css';

// Oppgave A4: vis vask, henting, levering og plassering, med "Endre"-lenker tilbake til hvert steg.
export function SummaryScreen() {
  const navigate = useNavigate();
  const { draft } = useOrderDraft();
  const { preferences, pickupSlot, deliverySlot } = draft;

  function washLabel(): string {
    if (!preferences) return '—';
    if (preferences.washMode === 'bruksanvisning') return 'Følg bruksanvisningen';
    const parts: string[] = [`${preferences.temperature}°`];
    if (preferences.fragranceFree) parts.push('parfymefritt');
    return `Egendefinert · ${parts.join(' · ')}`;
  }

  return (
    <Screen
      title="Ser dette riktig ut?"
      back="/bestill/plassering"
      action={
        <PrimaryButton disabled={!isDraftComplete(draft)} onClick={() => navigate('/bestill/sender')}>
          Bestill henting
        </PrimaryButton>
      }
    >
      <div className="summary-list">
        <div className="summary-row">
          <span className="summary-row__label">Vask</span>
          <span className="summary-row__value">{washLabel()}</span>
          <Link to="/bestill" className="summary-row__edit">Endre</Link>
        </div>
        <div className="summary-row">
          <span className="summary-row__label">Henting</span>
          <span className="summary-row__value">{pickupSlot ? formatSlot(pickupSlot) : '—'}</span>
          <Link to="/bestill/tid" className="summary-row__edit">Endre</Link>
        </div>
        <div className="summary-row">
          <span className="summary-row__label">Levering</span>
          <span className="summary-row__value">{deliverySlot ? formatSlot(deliverySlot) : '—'}</span>
          <Link to="/bestill/tid" className="summary-row__edit">Endre</Link>
        </div>
        <div className="summary-row">
          <span className="summary-row__label">Plassering</span>
          <span className="summary-row__value">Ved døra</span>
          <Link to="/bestill/plassering" className="summary-row__edit">Endre</Link>
        </div>
      </div>
    </Screen>
  );
}
