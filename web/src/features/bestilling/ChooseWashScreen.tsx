import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Icon } from '../../components/Icon';
import { useOrderDraft } from './orderDraft';
import type { Temperature } from '../../domain/order';
import './bestilling.css';

const TEMPERATURES: { value: Temperature; label: string }[] = [
  { value: 30, label: 'Skånsom' },
  { value: 40, label: 'Normal' },
  { value: 60, label: 'Varm' },
];

// Oppgave A1 (docs/pilot-oppgaver.md): hverdagsklær, "Følg bruksanvisningen" eller "Egendefinert"
// (temperatur 30/40/60 + parfymefritt).
export function ChooseWashScreen() {
  const navigate = useNavigate();
  const { draft, update } = useOrderDraft();
  const { preferences } = draft;
  const isBruksanvisning = preferences?.washMode === 'bruksanvisning';
  const custom = preferences?.washMode === 'egendefinert' ? preferences : null;

  function selectEgendefinert() {
    if (custom) return;
    update({ preferences: { washMode: 'egendefinert', temperature: 40, fragranceFree: false } });
  }

  return (
    <Screen
      title="Hvordan skal vi vaske?"
      back="/"
      backLabel="Avbryt"
      headerEnd="Steg 1 av 4"
      progress={{ step: 1, total: 4 }}
      action={
        <PrimaryButton disabled={preferences === null} onClick={() => navigate('/bestill/tid')}>
          Velg tid
        </PrimaryButton>
      }
    >
      <div className="info-box">
        <Icon name="bag" size={30} />
        <div>
          <p>
            <b>Hverdagsklær</b>
          </p>
          <p className="muted">Klær, sengetøy og håndklær i én pose</p>
        </div>
      </div>

      <div role="radiogroup" aria-label="Vaskemetode" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="wash-card" data-selected={isBruksanvisning}>
          <button
            role="radio"
            aria-checked={isBruksanvisning}
            className="wash-card__choice"
            onClick={() => update({ preferences: { washMode: 'bruksanvisning' } })}
          >
            <span className="wash-card__text">
              <span className="wash-card__title">
                Følg bruksanvisningen<span className="pill">Anbefalt</span>
              </span>
              <span className="muted">Vi leser vaskelappen på hvert plagg.</span>
            </span>
            <span className="radio-dot">{isBruksanvisning && <Icon name="check" size={16} />}</span>
          </button>
        </div>

        <div className="wash-card" data-selected={custom !== null}>
          <button role="radio" aria-checked={custom !== null} className="wash-card__choice" onClick={selectEgendefinert}>
            <span className="wash-card__text">
              <span className="wash-card__title">Egendefinert</span>
              <span className="muted">Velg temperatur og om vaskemiddelet skal være parfymefritt.</span>
            </span>
            <span className="radio-dot">{custom && <Icon name="check" size={16} />}</span>
          </button>

          {custom && (
            <div className="wash-card__options">
              <p className="kicker">Temperatur</p>
              <div className="box-grid" role="radiogroup" aria-label="Temperatur" style={{ '--columns': 3 } as CSSProperties}>
                {TEMPERATURES.map(({ value, label }) => (
                  <button
                    key={value}
                    role="radio"
                    aria-checked={custom.temperature === value}
                    className="choice-box"
                    onClick={() => update({ preferences: { ...custom, temperature: value } })}
                  >
                    <b>{value} °C</b>
                    <small>{label}</small>
                  </button>
                ))}
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={custom.fragranceFree}
                className="switch-row"
                onClick={() => update({ preferences: { ...custom, fragranceFree: !custom.fragranceFree } })}
              >
                <span className="switch-row__text">
                  <b>Parfymefritt vaskemiddel</b>
                  <span className="muted">{custom.fragranceFree ? 'På' : 'Av'}</span>
                </span>
                <span className="switch" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="reassurance">
        <Icon name="shield" size={22} />
        <span>Tøyet ditt vaskes alltid for seg, aldri sammen med andres.</span>
      </p>
    </Screen>
  );
}
