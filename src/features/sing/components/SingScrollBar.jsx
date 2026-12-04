import Icon from '../../../components/ui/Icon.jsx';
import { SCROLL_SPEED } from '../../practice/utils/practiceSettings.js';
import { useIdleControls } from '../../../hooks/useIdleControls.js';

/** Floating play / pause for automatic scrolling, with slower and faster. */
export default function SingScrollBar({ scrolling, onToggle, speed, onChangeSpeed }) {
  const { visible } = useIdleControls(3000);
  return (
    <div className={`sing-scroll-bar ${visible ? '' : 'sing-scroll-bar--idle'}`} role="group" aria-label="Desplazamiento automático">
      <button
        type="button"
        className="sing-scroll-bar__step"
        aria-label="Más lento"
        disabled={speed <= SCROLL_SPEED.MIN}
        onClick={() => onChangeSpeed(-1)}
      >
        <Icon name="minus" size={20} />
      </button>
      <button
        type="button"
        className={`sing-scroll-bar__play ${scrolling ? 'sing-scroll-bar__play--active' : ''}`}
        aria-label={scrolling ? 'Pausar desplazamiento' : 'Desplazar la letra automáticamente'}
        aria-pressed={scrolling}
        onClick={onToggle}
      >
        <Icon name={scrolling ? 'pause' : 'play'} size={24} filled={!scrolling} />
      </button>
      <button
        type="button"
        className="sing-scroll-bar__step"
        aria-label="Más rápido"
        disabled={speed >= SCROLL_SPEED.MAX}
        onClick={() => onChangeSpeed(1)}
      >
        <Icon name="add" size={20} />
      </button>
      <span className="sing-scroll-bar__speed" aria-live="polite">
        <span className="visually-hidden">Velocidad </span>
        {speed}
      </span>
    </div>
  );
}
