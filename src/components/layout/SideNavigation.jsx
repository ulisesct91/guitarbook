import { NavLink } from 'react-router';
import Icon from '../ui/Icon.jsx';
import { NAVIGATION_ITEMS } from './navigationItems.js';

export default function SideNavigation() {
  return (
    <nav className="side-nav" aria-label="Navegación principal">
      <div className="side-nav__brand">GuitarBook</div>
      <ul className="side-nav__list">
        {NAVIGATION_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} end={item.end} className="side-nav__link">
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
