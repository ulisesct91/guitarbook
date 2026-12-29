import { useNavigate } from 'react-router';
import { useAppModeStore } from '../../store/appModeStore.js';
import Icon from '../ui/Icon.jsx';
import BrandMark from './BrandMark.jsx';

const MODES = [
  {
    to: '/',
    icon: 'chords',
    title: 'Guitarra',
    description: 'Letras con acordes, transposición y práctica.',
  },
  {
    to: '/cantar',
    icon: 'sing',
    title: 'Himnario',
    description: 'Busca un himno y muestra solo la letra, para el culto.',
  },
];

/** First screen when the app opens: play guitar or sing. */
export default function ModeChooserPage() {
  const navigate = useNavigate();
  const markModeChosen = useAppModeStore((state) => state.markModeChosen);

  const choose = (to) => {
    markModeChosen();
    navigate(to, { replace: true });
  };

  return (
    <main className="mode-chooser">
      <div className="mode-chooser__inner">
        <p className="mode-chooser__brand">
          <BrandMark />
          <span>
            ICIAR <em>himnario</em>
          </span>
        </p>
        <h1 className="mode-chooser__title">¿Qué quieres hacer?</h1>
        <ul className="mode-chooser__options">
          {MODES.map((mode) => (
            <li key={mode.to}>
              <button type="button" className="mode-option" onClick={() => choose(mode.to)}>
                <span className="mode-option__icon" aria-hidden="true">
                  <Icon name={mode.icon} size={28} />
                </span>
                <span className="mode-option__text">
                  <span className="mode-option__title">{mode.title}</span>
                  <span className="mode-option__description">{mode.description}</span>
                </span>
                <Icon name="forward" size={20} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
