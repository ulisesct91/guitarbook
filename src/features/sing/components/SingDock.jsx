import Icon from '../../../components/ui/Icon.jsx';
import { useIdleControls } from '../../../hooks/useIdleControls.js';
import { SCROLL_SPEED } from '../../practice/utils/practiceSettings.js';
import { formatScrollSpeed } from '../utils/singSections.js';

/**
 * Bottom dock, below the words and never over them: jumps to each section and
 * the automatic scrolling (slower, play / pause, faster, speed). Fades while
 * scrolling and nobody touches it, so a projector shows only the words.
 */
export default function SingDock({ sections, onJump, scrolling, onToggle, speed, onChangeSpeed, pausedByHand, onResume }) {
  const { visible } = useIdleControls(3000);
  const quiet = scrolling && !visible;

  return (
    <div className={`sing-dock ${quiet ? 'sing-dock--idle' : ''}`}>
      {sections.length > 1 && (
        <nav className="sing-dock__sections" aria-label="Ir a una sección">
          {sections.map((section) => (
            <button key={section.id} type="button" className="sing-dock__section" onClick={() => onJump(section.id)}>
              {section.label}
              {section.number && ` ${section.number}`}
            </button>
          ))}
        </nav>
      )}

      <div className="sing-dock__transport" role="group" aria-label="Desplazamiento automático">
        <button
          type="button"
          className="sing-dock__step"
          aria-label="Más lento"
          aria-keyshortcuts="-"
          disabled={speed <= SCROLL_SPEED.MIN}
          onClick={() => onChangeSpeed(-1)}
        >
          <Icon name="minus" size={20} />
        </button>
        <button
          type="button"
          className={`sing-dock__play ${scrolling ? 'sing-dock__play--active' : ''}`}
          aria-label={scrolling ? 'Pausar desplazamiento' : 'Desplazar la letra automáticamente'}
          aria-keyshortcuts="Space"
          aria-pressed={scrolling}
          onClick={onToggle}
        >
          <Icon name={scrolling ? 'pause' : 'play'} size={22} filled={!scrolling} />
        </button>
        <button
          type="button"
          className="sing-dock__step"
          aria-label="Más rápido"
          aria-keyshortcuts="+"
          disabled={speed >= SCROLL_SPEED.MAX}
          onClick={() => onChangeSpeed(1)}
        >
          <Icon name="add" size={20} />
        </button>
        <span className="sing-dock__speed" aria-live="polite">
          <span className="visually-hidden">Velocidad </span>
          {formatScrollSpeed(speed)}
        </span>
        {pausedByHand && (
          <button type="button" className="sing-dock__resume" onClick={onResume}>
            <Icon name="play" size={14} filled />
            Reanudar
          </button>
        )}
      </div>
    </div>
  );
}
