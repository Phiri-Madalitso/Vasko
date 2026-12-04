import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { supabase } from '../../lib/supabase';
import { PrimaryButton } from '../../components/PrimaryButton';
import './innlogging.css';

// Pilot login: we create the users ourselves (ADR 0004). No sign-up, no password reset yet.
export function LoginScreen() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <main className="screen login">
      <div className="login__brand">
        <p className="login__logo" role="img" aria-label="Vasko">
          Vask<span>o</span>
        </p>
        <div className="divider" />
        <p className="login__slogan">Vask · Rens · Levert</p>
      </div>

      <form className="card login__form" onSubmit={submit}>
        <h1>Logg inn</h1>
        <label className="field">
          E-post
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          Passord
          <span className="login__password">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" onClick={() => setShowPassword((s) => !s)}>
              {showPassword ? 'Skjul' : 'Vis'}
            </button>
          </span>
        </label>
        {failed && (
          <p className="error" role="alert">
            E-post eller passord stemmer ikke. Prøv igjen.
          </p>
        )}
        <PrimaryButton type="submit" disabled={busy}>
          Logg inn
        </PrimaryButton>
      </form>

      <p className="muted" style={{ textAlign: 'center' }}>
        Får du ikke logget inn? Send oss en melding, så hjelper vi deg.
      </p>
    </main>
  );
}
