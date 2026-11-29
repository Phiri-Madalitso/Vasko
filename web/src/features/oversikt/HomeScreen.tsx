import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';

// Oppgave B2 (docs/pilot-oppgaver.md): vis aktiv ordre med forenklet status (listMyOrders +
// toCustomerStatus), lenke til /ordre/:id, og en rolig tomtilstand når det ikke finnes noen.
export function HomeScreen() {
  const navigate = useNavigate();

  return (
    <Screen title="Hei" action={<PrimaryButton onClick={() => navigate('/bestill')}>Bestill henting</PrimaryButton>} />
  );
}
