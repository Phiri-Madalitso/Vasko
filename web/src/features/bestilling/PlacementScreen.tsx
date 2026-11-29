import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';

// Oppgave A3: "Ved døra" er valgt. "Bod" og "Garasje" vises som placeholdere som ikke kan velges ennå.
export function PlacementScreen() {
  const navigate = useNavigate();

  return (
    <Screen
      title="Hvor setter du posen?"
      back="/bestill/tid"
      action={<PrimaryButton onClick={() => navigate('/bestill/oppsummering')}>Neste</PrimaryButton>}
    />
  );
}
