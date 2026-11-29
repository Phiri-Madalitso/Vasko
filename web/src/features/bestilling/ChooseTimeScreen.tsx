import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useOrderDraft } from './orderDraft';

// Oppgave A2: vis tidslukene som bokser. Først listAvailableSlots('henting'), deretter
// listAvailableSlots('levering', pickupSlot.id). Databasen skjuler fulle luker, andre områder og
// leveringer før behandlingstiden er over, så her trengs ingen egen filtrering.
// Lagre med update({ pickupSlot, deliverySlot }). Bruk formatSlot() for teksten.
export function ChooseTimeScreen() {
  const navigate = useNavigate();
  const { draft } = useOrderDraft();

  return (
    <Screen
      title="Når passer det?"
      back="/bestill"
      action={
        <PrimaryButton
          disabled={draft.pickupSlot === null || draft.deliverySlot === null}
          onClick={() => navigate('/bestill/plassering')}
        >
          Neste
        </PrimaryButton>
      }
    />
  );
}
