import { NavLink } from 'react-router';
import Icon from '../ui/Icon.jsx';
import { NAVIGATION_ITEMS } from './navigationItems.js';

const MOBILE_ITEMS = NAVIGATION_ITEMS.filter((item) => item.mobile);

export default function BottomNavigation() {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      <ul className="bottom-nav__list">
        {MOBILE_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} end={item.end} className="bottom-nav__link">
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
