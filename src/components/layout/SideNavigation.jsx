import { Link, NavLink } from 'react-router';
import Icon from '../ui/Icon.jsx';
import { NAVIGATION_ITEMS, SETTINGS_ITEM } from './navigationItems.js';

function NavItem({ item }) {
  return (
    <NavLink to={item.to} end={item.end} className="side-nav__link">
      <Icon name={item.icon} size={20} />
      <span>{item.label}</span>
    </NavLink>
  );
}

export default function SideNavigation() {
  return (
    <nav className="side-nav" aria-label="Navegación principal">
      <Link to="/" className="side-nav__brand" aria-label="GuitarBook, inicio">
        <span className="brand-mark" aria-hidden="true">
          <Icon name="chords" size={20} strokeWidth={2} />
        </span>
        <span>GuitarBook</span>
      </Link>
      <ul className="side-nav__list">
        {NAVIGATION_ITEMS.map((item) => (
          <li key={item.to}>
            <NavItem item={item} />
          </li>
        ))}
      </ul>
      <ul className="side-nav__list side-nav__footer">
        <li>
          <NavItem item={SETTINGS_ITEM} />
        </li>
      </ul>
    </nav>
  );
}
