import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import './bestilling.css';

// Oppgave A3: "Ved døra" er valgt. "Bod" og "Garasje" vises som placeholdere som ikke kan velges ennå.
export function PlacementScreen() {
  const navigate = useNavigate();

  return (
    <Screen
      title="Hvor setter du posen?"
      back="/bestill/tid"
      action={<PrimaryButton onClick={() => navigate('/bestill/oppsummering')}>Neste</PrimaryButton>}
    >
      <div className="placement-list" role="radiogroup" aria-label="Plassering">
        <button role="radio" aria-checked={true} className="placement-card">
          <span className="placement-card__label">
            Ved døra
          </span>
        </button>

        <div className="placement-card placement-card--soon" aria-disabled="true">
          <span className="placement-card__label">
            Bod
            <span className="placement-card__badge">kommer snart</span>
          </span>
        </div>

        <div className="placement-card placement-card--soon" aria-disabled="true">
          <span className="placement-card__label">
            Garasje
            <span className="placement-card__badge">kommer snart</span>
          </span>
        </div>
      </div>
    </Screen>
  );
}
