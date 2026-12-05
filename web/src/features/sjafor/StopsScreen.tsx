import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Screen } from '../../components/Screen';
import { RoleSwitch } from '../../components/RoleSwitch';
import { listMyStops, subscribeToMyStops } from '../../data/driver';
import { signOut } from '../../data/profile';
import { splitStops, stopWindow, taskOf } from '../../domain/driver';
import type { DriverStop } from '../../domain/driver';
import { slotParts } from '../../domain/format';
import { useSession } from '../innlogging/useSession';
import { useMyRole } from '../innlogging/useMyRole';
import './sjafor.css';

/** Today's route for the signed-in driver (or admin, who also drives in the pilot). */
export function StopsScreen() {
  const navigate = useNavigate();
  const session = useSession();
  const role = useMyRole();
  const uid = session?.user.id ?? null;
  const [stops, setStops] = useState<DriverStop[] | null>(null);
  const [error, setError] = useState(false);
  // An installed PWA has no reload button, so "Prøv igjen" bumps this to fetch again.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (uid === null) return;
    let cancelled = false;
    const load = () =>
      listMyStops()
        .then((next) => {
          if (!cancelled) {
            setStops(next);
            setError(false);
          }
        })
        .catch(() => !cancelled && setError(true));
    void load();
    // Admin assigning a stop shows up without reloading. A stop moved to someone else sends no event,
    // and the day can change while the phone sleeps, so reload whenever the app comes back into view.
    const unsubscribe = subscribeToMyStops(uid, () => void load());
    const onVisible = () => document.visibilityState === 'visible' && void load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [uid, attempt]);

  const logOut = () => void signOut().then(() => navigate('/logg-inn', { replace: true }));
  const { today, later } = splitStops(stops ?? []);
  const empty = stops !== null && today.length === 0 && later.length === 0;

  return (
    <Screen
      title="Dagens rute"
      headerEnd={role === 'admin' ? <RoleSwitch current="sjafor" /> : undefined}
      subtitle={stops === null ? undefined : today.length === 0 ? 'Ingen flere stopp i dag.' : `${today.length} stopp i dag`}
    >
      {error && (
        <div className="stop-error">
          <p className="error" role="alert">
            Vi fikk ikke hentet ruten. Prøv igjen om et øyeblikk.
          </p>
          <button type="button" className="button-secondary" onClick={() => setAttempt((n) => n + 1)}>
            Prøv igjen
          </button>
        </div>
      )}

      {stops === null && !error && (
        <div className="stop-list" role="status">
          <span className="visually-hidden">Henter dagens rute</span>
          <div className="skeleton" style={{ height: 96 }} />
          <div className="skeleton" style={{ height: 96 }} />
        </div>
      )}

      {empty && <p className="muted">Nye stopp dukker opp her når de blir tildelt deg.</p>}

      {today.length > 0 && (
        <ul className="stop-list" aria-label="I dag">
          {today.map((stop) => (
            <li key={stop.id}>
              <Link to={`/sjafor/stopp/${stop.id}`} className="stop-card">
                <span className="stop-card__time">{slotParts(stopWindow(stop)).hours}</span>
                <span className="stop-card__body">
                  <span className="kicker">{taskOf(stop.status)}</span>
                  <b>{stop.customerName}</b>
                  <span className="muted">{stop.addressLine}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {later.length > 0 && (
        <section className="stop-later" aria-labelledby="senere">
          <h2 id="senere">Senere</h2>
          <p className="muted">Adresse og telefon vises på selve dagen.</p>
          <ul className="stop-list">
            {later.map((stop) => {
              const when = slotParts(stopWindow(stop));
              return (
                <li key={stop.id}>
                  <Link to={`/sjafor/stopp/${stop.id}`} className="stop-card stop-card--later">
                    <span className="stop-card__time">
                      {when.weekday} {when.date}
                    </span>
                    <span className="stop-card__body">
                      <span className="kicker">{taskOf(stop.status)}</span>
                      <span className="muted">
                        {when.hours} · {stop.postalCode}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <button type="button" className="link stop-logout" onClick={logOut}>
        Logg ut
      </button>
    </Screen>
  );
}
