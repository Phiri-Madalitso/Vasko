import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useOrderDraft } from './orderDraft';
import type { Temperature } from '../../domain/order';
import './bestilling.css';

// Oppgave A1 (docs/pilot-oppgaver.md): hverdagsklær, "Følg bruksanvisningen" eller "Egendefinert"
// (temperatur 30/40/60 + parfymefritt). Lagre valget med update({ preferences }).
export function ChooseWashScreen() {
  const navigate = useNavigate();
  const { draft, update } = useOrderDraft();
  const { preferences } = draft;

  const isEgendefinert = preferences?.washMode === 'egendefinert';

  function selectBruksanvisning() {
    update({ preferences: { washMode: 'bruksanvisning' } });
  }

  function selectEgendefinert() {
    if (isEgendefinert) return;
    update({ preferences: { washMode: 'egendefinert', temperature: 40, fragranceFree: false } });
  }

  return (
    <Screen
      title="Hvordan vil du ha det vasket?"
      back="/"
      action={
        <PrimaryButton disabled={preferences === null} onClick={() => navigate('/bestill/tid')}>
          Neste
        </PrimaryButton>
      }
    >
      <p className="muted">Hverdagsklær</p>

      <div className="choice-list" role="radiogroup" aria-label="Vaskemetode">
        <button
          role="radio"
          aria-checked={preferences?.washMode === 'bruksanvisning'}
          className="choice-card"
          onClick={selectBruksanvisning}
        >
          Følg bruksanvisningen
        </button>
        <button
          role="radio"
          aria-checked={isEgendefinert}
          className="choice-card"
          onClick={selectEgendefinert}
        >
          Egendefinert
        </button>
      </div>

      {isEgendefinert && preferences.washMode === 'egendefinert' && (
        <div className="custom-prefs">
          <div className="pref-row">
            <span>Temperatur</span>
            <div className="pref-buttons" role="radiogroup" aria-label="Temperatur">
              {([30, 40, 60] as Temperature[]).map((temp) => (
                <button
                  key={temp}
                  role="radio"
                  aria-checked={preferences.temperature === temp}
                  className="pref-btn"
                  onClick={() => update({ preferences: { ...preferences, temperature: temp } })}
                >
                  {temp}°
                </button>
              ))}
            </div>
          </div>

          <div className="pref-row">
            <span>Parfymefritt</span>
            <div className="pref-buttons" role="radiogroup" aria-label="Parfymefritt">
              <button
                role="radio"
                aria-checked={preferences.fragranceFree}
                className="pref-btn"
                onClick={() => update({ preferences: { ...preferences, fragranceFree: true } })}
              >
                Ja
              </button>
              <button
                role="radio"
                aria-checked={!preferences.fragranceFree}
                className="pref-btn"
                onClick={() => update({ preferences: { ...preferences, fragranceFree: false } })}
              >
                Nei
              </button>
            </div>
          </div>
        </div>
      )}
    </Screen>
  );
}
