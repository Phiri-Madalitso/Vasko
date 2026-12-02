import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { listMyStops, setOrderStatus, subscribeToMyStops } from '../../data/driver';
import type { DriverStop } from '../../domain/driver';
import { isToday, nextStatus } from '../../domain/driver';
import { HomeTab } from './HomeTab';
import { OrdersTab } from './OrdersTab';
import { MapTab } from './MapTab';
import { MeTab } from './MeTab';
import { StopScreen } from './StopScreen';
import { Icon } from './Icon';
import './sjafor.css';

type Tab = 'home' | 'map' | 'orders' | 'me';

export function SjaforApp() {
  const [stops, setStops] = useState<DriverStop[] | null>(null);
  const [driverUid, setDriverUid] = useState<string | null>(null);
  const [fetchTick, setFetchTick] = useState(0);
  const [tab, setTab] = useState<Tab>('home');
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [mapFocusId, setMapFocusId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data: { user } }) => {
      setDriverUid(user?.id ?? null);
    });
  }, []);

  useEffect(() => {
    if (driverUid === null) return;
    let cancelled = false;
    void listMyStops()
      .then((s) => { if (!cancelled) { setStops(s); setError(null); } })
      .catch(() => { if (!cancelled) setError('Noe gikk galt. Prøv igjen om et øyeblikk.'); });
    return () => { cancelled = true; };
  }, [driverUid, fetchTick]);

  useEffect(() => {
    if (!driverUid) return;
    return subscribeToMyStops(driverUid, () => setFetchTick((t) => t + 1));
  }, [driverUid]);

  const handleAdvance = async (stop: DriverStop): Promise<void> => {
    const next = nextStatus(stop.status);
    if (!next) return;
    await setOrderStatus(stop.id, next);
    setFetchTick((t) => t + 1);
  };

  const handleShowMap = (stopId: string) => {
    setMapFocusId(stopId);
    setTab('map');
  };

  // If stop was advanced to levert it disappears from stops; selectedStop becomes null and we fall back to tabs.
  const selectedStop = selectedStopId !== null ? (stops?.find((s) => s.id === selectedStopId) ?? null) : null;
  const openCount = stops?.filter(isToday).length ?? 0;

  if (selectedStop !== null) {
    return (
      <StopScreen
        stop={selectedStop}
        onBack={() => setSelectedStopId(null)}
        onAdvance={handleAdvance}
      />
    );
  }

  return (
    <div className="sj-screen">
      {stops === null ? (
        <Skeleton />
      ) : (
        <>
          {error !== null && (
            <p className="error" role="alert" style={{ padding: '8px 24px', margin: 0 }}>
              {error}
            </p>
          )}
          {tab === 'home' && (
            <HomeTab
              stops={stops}
              onSelectStop={setSelectedStopId}
              onAdvance={handleAdvance}
              onShowMap={handleShowMap}
            />
          )}
          {tab === 'orders' && (
            <OrdersTab stops={stops} onSelectStop={setSelectedStopId} onAdvance={handleAdvance} />
          )}
          {tab === 'map' && (
            <MapTab
              stops={stops}
              onSelectStop={setSelectedStopId}
              initialFocusId={mapFocusId}
            />
          )}
          {tab === 'me' && <MeTab stops={stops} />}
          <NavBar tab={tab} setTab={setTab} openCount={openCount} />
        </>
      )}
    </div>
  );
}

type NavBarProps = { tab: Tab; setTab: (t: Tab) => void; openCount: number };

function NavBar({ tab, setTab, openCount }: NavBarProps) {
  return (
    <nav className="sj-tabs" aria-label="Hovednavigasjon">
      <button className="sj-tab" aria-current={tab === 'home' ? 'page' : undefined} onClick={() => setTab('home')}>
        <Icon name="home" size={24} />
        Hjem
      </button>
      <button className="sj-tab" aria-current={tab === 'map' ? 'page' : undefined} onClick={() => setTab('map')}>
        <Icon name="map" size={24} />
        Kart
      </button>
      <button
        className="sj-tab"
        aria-current={tab === 'orders' ? 'page' : undefined}
        onClick={() => setTab('orders')}
      >
        <Icon name="list" size={24} />
        Oppdrag
        {openCount > 0 && <span className="sj-badge">{openCount}</span>}
      </button>
      <button className="sj-tab" aria-current={tab === 'me' ? 'page' : undefined} onClick={() => setTab('me')}>
        <Icon name="person" size={24} />
        Meg
      </button>
    </nav>
  );
}

function Skeleton() {
  return (
    <div style={{ padding: '24px' }}>
      <div className="sj-skeleton" style={{ height: '200px', borderRadius: '0 0 32px 32px', marginBottom: '24px' }} />
      {[1, 2, 3].map((i) => (
        <div key={i} className="sj-skeleton sj-skeleton--card" style={{ marginBottom: '8px' }} />
      ))}
    </div>
  );
}
