import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { getMyProfile, signOut } from '../../data/profile';
import { initials } from '../../domain/profile';
import type { Profile } from '../../domain/profile';
import './profil.css';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; profile: Profile };

// Read-only for the pilot: the team creates the accounts (ADR 0004), so changes go through us.
export function ProfileScreen() {
  const navigate = useNavigate();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [signOutFailed, setSignOutFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMyProfile()
      .then((profile) => !cancelled && setState({ kind: 'ready', profile }))
      .catch(() => !cancelled && setState({ kind: 'error' }));
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSignOut() {
    try {
      await signOut();
      navigate('/logg-inn', { replace: true });
    } catch {
      setSignOutFailed(true);
    }
  }

  return (
    <Screen nav="profil">
      {state.kind === 'loading' && (
        <div role="status" className="profile__head">
          <span className="visually-hidden">Laster profilen din</span>
          <div className="skeleton profile__avatar" />
          <div className="skeleton" style={{ width: 180, height: 32 }} />
        </div>
      )}

      {state.kind === 'error' && (
        <p className="error" role="alert">
          Vi fikk ikke vist profilen din akkurat nå. Prøv igjen om et øyeblikk.
        </p>
      )}

      {state.kind === 'ready' && (
        <>
          <div className="profile__head">
            <span className="profile__avatar" aria-hidden="true">
              {initials(state.profile.name)}
            </span>
            <h1>{state.profile.name}</h1>
            <span className="pill profile__badge">Grunnleggermedlem</span>
          </div>

          <dl className="card profile__details">
            <Row label="E-post" value={state.profile.email} />
            <Row label="Mobil" value={state.profile.phone} />
            <Row label="Adresse" value={state.profile.addressLine} />
            <Row label="Postnummer" value={state.profile.postalCode} />
          </dl>

          <p className="muted" style={{ textAlign: 'center' }}>
            Kontoen er laget av Vasko-teamet for piloten. Ta kontakt hvis noe skal endres.
          </p>
        </>
      )}

      {signOutFailed && (
        <p className="error" role="alert">
          Vi fikk ikke logget deg ut. Prøv igjen om et øyeblikk.
        </p>
      )}
      <button type="button" className="button-secondary" onClick={() => void handleSignOut()}>
        Logg ut
      </button>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="profile__row">
      <dt>{label}</dt>
      <dd>{value ?? 'Ikke satt'}</dd>
    </div>
  );
}
