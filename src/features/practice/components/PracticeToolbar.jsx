import { useId, useState } from 'react';
import Icon from '../../../components/ui/Icon.jsx';
import { KEY_MODES, NOTATIONS, listKeys, parseKey, semitonesBetweenKeys, toSignedSemitones, transposeKey } from '../../music-engine/index.js';
import { FONT_SIZE, SCROLL_SPEED, formatSemitones, stepFontSize } from '../utils/practiceSettings.js';

const NOTATION_LABELS = {
  [NOTATIONS.AUTO]: 'Automática',
  [NOTATIONS.SHARPS]: 'Sostenidos (♯)',
  [NOTATIONS.FLATS]: 'Bemoles (♭)',
};

export default function PracticeToolbar({
  preferences,
  practiceKey,
  originalKey,
  onChange,
  scrolling,
  onToggleScroll,
  focused,
  onToggleFocus,
}) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const panelId = useId();
  const semitones = preferences.transpose_semitones;
  const transposeBy = (delta) => onChange((current) => ({ transpose_semitones: current.transpose_semitones + delta }));
  const resizeBy = (direction) => onChange((current) => ({ font_size: stepFontSize(current.font_size, direction) }));

  return (
    <div className="practice-toolbar">
      {optionsOpen && (
        <PracticeOptions
          id={panelId}
          preferences={preferences}
          originalKey={originalKey}
          onChange={onChange}
        />
      )}
      <div className="practice-toolbar__bar" role="toolbar" aria-label="Controles de práctica">
        <div className="practice-toolbar__group">
          <button type="button" className="icon-button" aria-label="Bajar un semitono" onClick={() => transposeBy(-1)}>
            <Icon name="minus" />
          </button>
          <output className="practice-toolbar__key" aria-live="polite" aria-label="Transposición">
            <span className="practice-toolbar__key-name">{practiceKey ?? 'Tono'}</span>
            <span className="practice-toolbar__offset">{formatSemitones(semitones)}</span>
          </output>
          <button type="button" className="icon-button" aria-label="Subir un semitono" onClick={() => transposeBy(1)}>
            <Icon name="add" />
          </button>
        </div>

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
            className={`icon-button ${scrolling ? 'icon-button--active-accent' : ''}`}
            aria-label="Desplazamiento automático"
            aria-pressed={scrolling}
            onClick={onToggleScroll}
          >
            <Icon name={scrolling ? 'pause' : 'play'} filled={!scrolling} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={focused ? 'Salir de pantalla completa' : 'Pantalla completa'}
            onClick={onToggleFocus}
          >
            <Icon name={focused ? 'close' : 'expand'} />
          </button>
          <button
            type="button"
            className="icon-button"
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
        className="button button--quiet"
        disabled={preferences.transpose_semitones === 0 && preferences.notation === NOTATIONS.AUTO}
        onClick={() => onChange({ transpose_semitones: 0, notation: NOTATIONS.AUTO })}
      >
        Volver al tono original
      </button>
    </div>
  );
}
