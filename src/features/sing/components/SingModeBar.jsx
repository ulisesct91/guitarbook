import { Link } from 'react-router';
import BrandMark from '../../../components/layout/BrandMark.jsx';
import Icon from '../../../components/ui/Icon.jsx';

/** Top bar of sing mode, with the way back to guitar mode. */
export default function SingModeBar() {
  return (
    <header className="sing-mode-bar">
      <p className="sing-mode-bar__brand">
        <BrandMark />
        <span>
          ICIAR <em>himnario</em>
        </span>
      </p>
      <Link to="/" className="button sing-mode-bar__switch">
        <Icon name="chords" size={18} />
        <span>Modo guitarra</span>
      </Link>
    </header>
  );
}
