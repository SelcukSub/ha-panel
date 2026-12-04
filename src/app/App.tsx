import { HashRouter, Route, Routes, useLocation } from 'react-router';
import { useHome } from '../data/store';
import { PageSkeleton } from './PageSkeleton';
import { useIdle } from './useIdle';
import { Screensaver } from '../features/screensaver/Screensaver';
import { SystemPage } from '../features/system/SystemPage';
import { EnergyPage } from '../features/energy/EnergyPage';
import { Toaster } from '../ui/Toaster';
import { RoomsPage } from '../features/rooms/RoomsPage';
import type { PanelConfig } from '../config/schema';
import { ConfigContext } from './bootstrap';
import { Sidebar } from './Sidebar';
import { ConnectionBanner } from './ConnectionBanner';
import { HomePage } from '../features/home/HomePage';
import { RoomPage } from '../features/room/RoomPage';
import { LightsPage } from '../features/lights/LightsPage';
import { ClimatePage } from '../features/climate/ClimatePage';
import { SecurityPage } from '../features/security/SecurityPage';
import { DevicesPage } from '../features/devices/DevicesPage';
import { CamerasPage } from '../features/cameras/CamerasPage';
import { SHELL_ID } from '../ui/inShell';

export function App({ config }: { config: PanelConfig }) {
  return (
    <ConfigContext.Provider value={config}>
      <HashRouter>
        <div id={SHELL_ID} data-testid="app-shell" className="relative mx-auto flex h-[800px] w-[1280px] overflow-hidden bg-ground text-ink">
          <Sidebar />
          <div className="flex min-w-0 grow flex-col">
            <PageRoutes />
          </div>
          <ConnectionBanner />
          <Toaster />
          <IdleScreensaver minutes={config.screensaver.idleMinutes} />
        </div>
      </HashRouter>
    </ConfigContext.Provider>
  );
}

function PageRoutes() {
  const location = useLocation();
  const ready = useHome((s) => Object.keys(s.entities).length > 0);
  if (!ready) return <PageSkeleton />;
  // No page transition: Android WebView paints an animated-opacity layer white for a frame, which flickers.
  return (
    <div className="flex min-h-0 grow flex-col">
      <Routes location={location}>
        <Route path="/" element={<HomePage />} />
        <Route path="/rooms" element={<RoomsPage />} />
        <Route path="/room/:id" element={<RoomPage />} />
        <Route path="/lights" element={<LightsPage />} />
        <Route path="/climate" element={<ClimatePage />} />
        <Route path="/security" element={<SecurityPage />} />
        <Route path="/devices" element={<DevicesPage />} />
        <Route path="/cameras" element={<CamerasPage />} />
        <Route path="/system" element={<SystemPage />} />
        <Route path="/energy" element={<EnergyPage />} />
      </Routes>
    </div>
  );
}

function IdleScreensaver({ minutes }: { minutes: number }) {
  const { idle, wake } = useIdle(minutes * 60_000);
  return idle ? <Screensaver onWake={wake} /> : null;
}
