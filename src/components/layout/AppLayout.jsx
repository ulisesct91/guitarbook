import { Outlet } from 'react-router';
import SideNavigation from './SideNavigation.jsx';
import BottomNavigation from './BottomNavigation.jsx';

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
    </div>
  );
}
