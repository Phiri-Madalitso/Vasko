import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useOrderDraft } from './orderDraft';

// Oppgave A1 (docs/pilot-oppgaver.md): hverdagsklær, "Følg bruksanvisningen" eller "Egendefinert"
// (temperatur 30/40/60 + parfymefritt). Lagre valget med update({ preferences }).
export function ChooseWashScreen() {
  const navigate = useNavigate();
  const { draft } = useOrderDraft();

  return (
    <Screen
      title="Hvordan vil du ha det vasket?"
      back="/"
      action={
        <PrimaryButton disabled={draft.preferences === null} onClick={() => navigate('/bestill/tid')}>
          Neste
        </PrimaryButton>
      }
    >
      <p className="muted">Hverdagsklær</p>
    </Screen>
  );
}
