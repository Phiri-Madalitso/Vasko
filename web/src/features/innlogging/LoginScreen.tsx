import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { supabase } from '../../lib/supabase';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';

// Pilot login: we create the users ourselves (ADR 0004). No sign-up, no password reset yet.
export function LoginScreen() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setFailed(true);
      return;
    }
    navigate('/', { replace: true });
  }

  return (
    <form onSubmit={submit}>
      <Screen
        title="Velkommen"
        action={
          <PrimaryButton type="submit" disabled={busy}>
            Logg inn
          </PrimaryButton>
        }
      >
        <label className="field">
          E-post
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          Passord
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {failed && (
          <p className="error" role="alert">
            E-post eller passord stemmer ikke. Prøv igjen.
          </p>
        )}
        <p className="muted">Får du ikke logget inn? Send oss en melding, så hjelper vi deg.</p>
      </Screen>
    </form>
  );
}
