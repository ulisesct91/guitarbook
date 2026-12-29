import { Link, NavLink } from 'react-router';
import { AUTH_STATUS, useSyncStore } from '../../store/syncStore.js';
import Icon from '../ui/Icon.jsx';
import BrandMark from './BrandMark.jsx';
import { ADD_SONG_ITEM, NAVIGATION_ITEMS, SETTINGS_ITEM, SING_MODE_ITEM } from './navigationItems.js';

function NavItem({ item }) {
  return (
    <NavLink to={item.to} end={item.end} className="side-nav__link">
      <Icon name={item.icon} size={20} />
      <span>{item.label}</span>
    </NavLink>
  );
}

/** Who is signed in (for sync), shown quietly above the settings link. */
function AccountSummary() {
  const authStatus = useSyncStore((state) => state.authStatus);
  const email = useSyncStore((state) => state.user?.email ?? null);
  const signedIn = authStatus === AUTH_STATUS.SIGNED_IN;

  return (
    <Link to="/settings" className={`side-nav__account ${signedIn ? 'side-nav__account--synced' : ''}`}>
      <span className={`side-nav__avatar ${signedIn ? '' : 'side-nav__avatar--local'}`} aria-hidden="true">
        {signedIn && email ? email.charAt(0).toUpperCase() : null}
      </span>
      <span className="side-nav__account-text">
        <span className="side-nav__account-name">{signedIn ? (email ?? 'Sesión iniciada') : 'En este dispositivo'}</span>
        <span className="side-nav__account-meta">{signedIn ? 'Sincronizado' : 'Sin sincronizar'}</span>
      </span>
    </Link>
  );
}

export default function SideNavigation() {
  return (
    <nav className="side-nav" aria-label="Navegación principal">
      <Link to="/" className="side-nav__brand" aria-label="ICIAR himnario, inicio">
        <BrandMark />
        <span className="side-nav__wordmark">
          ICIAR <em>himnario</em>
        </span>
      </Link>

      <Link to={ADD_SONG_ITEM.to} className="button button--primary side-nav__add">
        <Icon name="add" size={18} />
        <span>{ADD_SONG_ITEM.label}</span>
      </Link>

      <ul className="side-nav__list">
        {NAVIGATION_ITEMS.filter((item) => item !== ADD_SONG_ITEM).map((item) => (
          <li key={item.to}>
            <NavItem item={item} />
          </li>
        ))}
      </ul>

      <div className="side-nav__footer">
        <AccountSummary />
        <ul className="side-nav__list">
          <li>
            <NavItem item={SING_MODE_ITEM} />
          </li>
          <li>
            <NavItem item={SETTINGS_ITEM} />
          </li>
        </ul>
      </div>
    </nav>
  );
}
