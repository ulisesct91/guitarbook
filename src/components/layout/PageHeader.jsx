import { Link } from 'react-router';
import Icon from '../ui/Icon.jsx';

export default function PageHeader({ title, description, actions, backTo, backLabel = 'Volver' }) {
  return (
    <header className="page-header">
      {backTo && (
        <Link to={backTo} className="page-header__back">
          <Icon name="back" size={18} />
          <span>{backLabel}</span>
        </Link>
      )}
      <div className="page-header__row">
        <div>
          <h1>{title}</h1>
          {description && <p className="page-header__description">{description}</p>}
        </div>
        {actions && <div className="page-header__actions">{actions}</div>}
      </div>
    </header>
  );
}
