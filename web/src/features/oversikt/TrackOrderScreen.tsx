import { useParams } from 'react-router';
import { Screen } from '../../components/Screen';

// Oppgave B3: "Følg bestillingen". Hent ordren med getOrder(id), lytt med subscribeToOrder(id),
// og vis de fem stegene i CUSTOMER_STATUSES med det aktive markert. Her spør vi også om
// tillatelse til pushvarsler første gang (oppgave B4).
export function TrackOrderScreen() {
  const { id } = useParams();

  return (
    <Screen title="Følg bestillingen" back="/">
      {id === undefined && (
        <p className="error" role="alert">
          Fant ikke bestillingen.
        </p>
      )}
    </Screen>
  );
}
