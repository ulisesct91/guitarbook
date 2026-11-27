import { NavLink } from 'react-router';
import Icon from '../ui/Icon.jsx';
import { MOBILE_ITEMS } from './navigationItems.js';

export default function BottomNavigation() {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      <ul className="bottom-nav__list">
        {MOBILE_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={`bottom-nav__link ${item.to === '/songs/new' ? 'bottom-nav__link--add' : ''}`}
            >
              <span className="bottom-nav__icon">
                <Icon name={item.icon} size={22} />
              </span>
              <span className="bottom-nav__label">{item.shortLabel}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
