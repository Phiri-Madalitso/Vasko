import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Icon } from '../../components/Icon';
import type { IconName } from '../../components/Icon';
import './bestilling.css';

const COMING_SOON: { label: string; icon: IconName }[] = [
  { label: 'I bod', icon: 'shed' },
  { label: 'I garasjen', icon: 'garage' },
];

// Oppgave A3: "Ved døra" er valgt. Bod og garasje er ikke med i piloten.
export function PlacementScreen() {
  const navigate = useNavigate();

  return (
    <Screen
      title="Hvor står posen?"
      subtitle="Vi henter og leverer på samme sted."
      back="/bestill/tid"
      headerEnd="Steg 3 av 4"
      progress={{ step: 3, total: 4 }}
      action={<PrimaryButton onClick={() => navigate('/bestill/oppsummering')}>Se over bestillingen</PrimaryButton>}
    >
      <div role="radiogroup" aria-label="Plassering" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div role="radio" aria-checked={true} tabIndex={0} className="place-option" data-selected="true">
          <span className="place-option__icon">
            <Icon name="door" size={26} />
          </span>
          <span className="place-option__text">
            <b>Ved døra</b>
            <span className="muted">Under tak ved inngangen</span>
          </span>
          <span className="radio-dot" data-selected="true">
            <Icon name="check" size={16} />
          </span>
        </div>
        {COMING_SOON.map(({ label, icon }) => (
          <div key={label} role="radio" aria-checked={false} aria-disabled="true" className="place-option">
            <span className="place-option__icon">
              <Icon name={icon} size={26} />
            </span>
            <span className="place-option__text">{label}</span>
            <span className="pill">Kommer snart</span>
          </div>
        ))}
      </div>

      <p className="reassurance">
        <Icon name="bag" size={22} />
        <span>Første gang kommer vi med posen.</span>
      </p>
    </Screen>
  );
}
