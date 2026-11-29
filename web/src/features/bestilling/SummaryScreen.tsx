import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { isDraftComplete } from '../../domain/order';
import { useOrderDraft } from './orderDraft';

// Oppgave A4: vis vask, henting, levering og plassering, med "Endre"-lenker tilbake til hvert steg.
export function SummaryScreen() {
  const navigate = useNavigate();
  const { draft } = useOrderDraft();

  return (
    <Screen
      title="Ser dette riktig ut?"
      back="/bestill/plassering"
      action={
        <PrimaryButton disabled={!isDraftComplete(draft)} onClick={() => navigate('/bestill/sender')}>
          Bestill henting
        </PrimaryButton>
      }
    />
  );
}
