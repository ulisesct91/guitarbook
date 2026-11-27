import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import SideNavigation from './SideNavigation.jsx';
import BottomNavigation from './BottomNavigation.jsx';
import ToastRegion from '../ui/ToastRegion.jsx';

export default function AppLayout() {
  const { pathname } = useLocation();

  return (
    <div className="app-layout">
      <a className="skip-link" href="#main-content">
        Saltar al contenido
      </a>
      <SideNavigation />
      <main id="main-content" className="app-main" tabIndex={-1}>
        {/* Keyed by path so each screen fades in; filter changes (search params) do not replay it. */}
        <div key={pathname} className="route-view">
          <Outlet />
        </div>
      </main>
      <BottomNavigation />
      <ToastRegion />
      {/* New pages open at the top (e.g. the next song of a playlist); going back restores the position. */}
      <ScrollRestoration />
    </div>
  );
}
