import { useId, useState } from 'react';
import Icon from '../../../components/ui/Icon.jsx';
import { KEY_MODES, NOTATIONS, listKeys, parseKey, semitonesBetweenKeys, toSignedSemitones, transposeKey } from '../../music-engine/index.js';
import { FONT_SIZE, SCROLL_SPEED, stepFontSize } from '../utils/practiceSettings.js';
import TransposeControl from './TransposeControl.jsx';

const NOTATION_LABELS = {
  [NOTATIONS.AUTO]: 'Automática',
  [NOTATIONS.SHARPS]: 'Sostenidos (♯)',
  [NOTATIONS.FLATS]: 'Bemoles (♭)',
};

/** Fixed practice controls: key, text size, auto-scroll, fullscreen and settings. */
export default function PracticeToolbar({
  preferences,
  practiceKey,
  originalKey,
  onChange,
  scrolling,
  onToggleScroll,
  fullscreen,
}) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const panelId = useId();
  const changeSpeedBy = (step) =>
    onChange((current) => ({
      scroll_speed: Math.min(SCROLL_SPEED.MAX, Math.max(SCROLL_SPEED.MIN, current.scroll_speed + step)),
    }));
  const resizeBy = (direction) => onChange((current) => ({ font_size: stepFontSize(current.font_size, direction) }));

  return (
    <div className="practice-toolbar">
      {optionsOpen && <PracticeOptions id={panelId} preferences={preferences} originalKey={originalKey} onChange={onChange} />}
      {/* While scrolling, the speed is one tap away instead of inside the options. */}
      {scrolling && (
        <div className="practice-toolbar__speed" role="group" aria-label="Velocidad de desplazamiento">
          <button
            type="button"
            className="icon-button"
            aria-label="Más lento"
            disabled={preferences.scroll_speed <= SCROLL_SPEED.MIN}
            onClick={() => changeSpeedBy(-1)}
          >
            <Icon name="minus" />
          </button>
          <span className="practice-toolbar__speed-label">Velocidad</span>
          <span className="practice-toolbar__speed-value" aria-live="polite" aria-label={`Velocidad ${preferences.scroll_speed}`}>
            {preferences.scroll_speed}
          </span>
          <button
            type="button"
            className="icon-button"
            aria-label="Más rápido"
            disabled={preferences.scroll_speed >= SCROLL_SPEED.MAX}
            onClick={() => changeSpeedBy(1)}
          >
            <Icon name="add" />
          </button>
        </div>
      )}
      <div className="practice-toolbar__bar" role="toolbar" aria-label="Controles de práctica">
        <TransposeControl
          className="practice-toolbar__transpose"
          practiceKey={practiceKey}
          semitones={preferences.transpose_semitones}
          onTranspose={(delta) => onChange((current) => ({ transpose_semitones: current.transpose_semitones + delta }))}
        />

        <div className="practice-toolbar__group">
          <button
            type="button"
            className="icon-button practice-toolbar__text-button"
            aria-label="Reducir tamaño de letra"
            disabled={preferences.font_size <= FONT_SIZE.MIN}
            onClick={() => resizeBy(-1)}
          >
            <span aria-hidden="true">A−</span>
          </button>
          <button
            type="button"
            className="icon-button practice-toolbar__text-button practice-toolbar__text-button--large"
            aria-label="Aumentar tamaño de letra"
            disabled={preferences.font_size >= FONT_SIZE.MAX}
            onClick={() => resizeBy(1)}
          >
            <span aria-hidden="true">A+</span>
          </button>
        </div>

        <div className="practice-toolbar__group">
          <button
            type="button"
            className={`practice-toolbar__play ${scrolling ? 'practice-toolbar__play--active' : ''}`}
            aria-label="Desplazamiento automático"
            aria-pressed={scrolling}
            onClick={onToggleScroll}
          >
            <Icon name={scrolling ? 'pause' : 'play'} filled={!scrolling} />
          </button>
          {fullscreen.supported && (
            <button
              type="button"
              className="icon-button"
              aria-label={fullscreen.active ? 'Salir de pantalla completa' : 'Pantalla completa'}
              onClick={fullscreen.toggle}
            >
              <Icon name={fullscreen.active ? 'shrink' : 'expand'} />
            </button>
          )}
          <button
            type="button"
            className={`icon-button ${optionsOpen ? 'icon-button--pressed' : ''}`}
            aria-label="Más opciones"
            aria-expanded={optionsOpen}
            aria-controls={panelId}
            onClick={() => setOptionsOpen((open) => !open)}
          >
            <Icon name="sliders" />
          </button>
        </div>
      </div>
    </div>
  );
}

function PracticeOptions({ id, preferences, originalKey, onChange }) {
  const mode = originalKey ? parseKey(originalKey).mode : KEY_MODES.MAJOR;
  const currentKey = originalKey ? transposeKey(originalKey, preferences.transpose_semitones) : null;
  const keyOptions = listKeys(mode);
  if (currentKey && !keyOptions.includes(currentKey)) keyOptions.unshift(currentKey);

  return (
    <div id={id} className="practice-options">
      {originalKey && (
        <label className="practice-options__field">
          <span>Tocar en</span>
          <select
            value={currentKey}
            onChange={(event) =>
              onChange({ transpose_semitones: toSignedSemitones(semitonesBetweenKeys(originalKey, event.target.value)) })
            }
          >
            {keyOptions.map((key) => (
              <option key={key} value={key}>
                {key}
                {key === transposeKey(originalKey, 0) ? ' (original)' : ''}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="practice-options__field">
        <span>Notación</span>
        <select value={preferences.notation} onChange={(event) => onChange({ notation: event.target.value })}>
          {Object.values(NOTATIONS).map((notation) => (
            <option key={notation} value={notation}>
              {NOTATION_LABELS[notation]}
            </option>
          ))}
        </select>
      </label>

      <label className="practice-options__field">
        <span>Velocidad de desplazamiento: {preferences.scroll_speed}</span>
        <input
          type="range"
          min={SCROLL_SPEED.MIN}
          max={SCROLL_SPEED.MAX}
          step="1"
          value={preferences.scroll_speed}
          onChange={(event) => onChange({ scroll_speed: Number(event.target.value) })}
        />
      </label>

      <button
        type="button"
        className="button practice-options__reset"
        disabled={preferences.transpose_semitones === 0 && preferences.notation === NOTATIONS.AUTO}
        onClick={() => onChange({ transpose_semitones: 0, notation: NOTATIONS.AUTO })}
      >
        Volver al tono original
      </button>
    </div>
  );
}
