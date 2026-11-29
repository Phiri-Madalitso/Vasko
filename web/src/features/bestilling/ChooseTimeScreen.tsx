import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useOrderDraft } from './orderDraft';

// Oppgave A2: vis tidslukene admin har lagt inn som bokser (listAvailableSlots('henting') og
// listAvailableSlots('levering')). Leveringsluker som starter før hentingen slutter, skjules.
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
