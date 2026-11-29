import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { LoginScreen } from './features/innlogging/LoginScreen';
import { RequireAuth } from './features/innlogging/RequireAuth';
import { OrderDraftLayout } from './features/bestilling/OrderDraftLayout';
import { ChooseWashScreen } from './features/bestilling/ChooseWashScreen';
import { ChooseTimeScreen } from './features/bestilling/ChooseTimeScreen';
import { PlacementScreen } from './features/bestilling/PlacementScreen';
import { SummaryScreen } from './features/bestilling/SummaryScreen';
import { SubmittingScreen } from './features/bestilling/SubmittingScreen';
import { HomeScreen } from './features/oversikt/HomeScreen';
import { TrackOrderScreen } from './features/oversikt/TrackOrderScreen';

// Routes are the seam between the two halves:
//   /bestill/*  → person A (order flow)
//   /, /ordre/* → person B (home and tracking)
export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/logg-inn" element={<LoginScreen />} />
        <Route element={<RequireAuth />}>
          <Route path="/" element={<HomeScreen />} />
          <Route path="/ordre/:id" element={<TrackOrderScreen />} />
          <Route path="/bestill" element={<OrderDraftLayout />}>
            <Route index element={<ChooseWashScreen />} />
            <Route path="tid" element={<ChooseTimeScreen />} />
            <Route path="plassering" element={<PlacementScreen />} />
            <Route path="oppsummering" element={<SummaryScreen />} />
            <Route path="sender" element={<SubmittingScreen />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
