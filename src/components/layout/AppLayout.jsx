import { Outlet, ScrollRestoration } from 'react-router';
import SideNavigation from './SideNavigation.jsx';
import BottomNavigation from './BottomNavigation.jsx';
import ToastRegion from '../ui/ToastRegion.jsx';

export default function AppLayout() {
  return (
    <div className="app-layout">
      <a className="skip-link" href="#main-content">
        Saltar al contenido
      </a>
      <SideNavigation />
      <main id="main-content" className="app-main" tabIndex={-1}>
        <Outlet />
      </main>
      <BottomNavigation />
      <ToastRegion />
      {/* New pages open at the top (e.g. the next song of a playlist); going back restores the position. */}
      <ScrollRestoration />
    </div>
  );
}
