import { formatChord } from '../../music-engine/index.js';
import { getSectionLabel } from '../../songs/components/songLabels.js';

/**
 * Shows the progression being placed and which chord goes next. Tapping a
 * chord makes it the next one.
 */
export default function ChordSequenceBar({ source, progression, index, completed, canUndo, onJump, onSkip, onUndo, onFinish }) {
  const next = progression[index];

  return (
    <div className="sequence-bar" role="region" aria-label="Colocar acordes en secuencia">
      <div className="sequence-bar__header">
        <p className="sequence-bar__status" aria-live="polite">
          {completed && <span className="sequence-bar__note">Progresión completa, vuelve a empezar. </span>}
          Siguiente: <span className="chord-symbol">{formatChord(next.chord)}</span>{' '}
          <span className="sequence-bar__count">
            ({index + 1} de {progression.length})
          </span>
        </p>
        <div className="sequence-bar__actions">
          <button type="button" className="button button--quiet" onClick={onUndo} disabled={!canUndo}>
            Deshacer
          </button>
          <button type="button" className="button button--quiet" onClick={onSkip}>
            Saltar
          </button>
          <button type="button" className="button button--primary" onClick={onFinish}>
            Terminar
          </button>
        </div>
      </div>
      <p className="sequence-bar__hint">
        Progresión de «{getSectionLabel(source)}». Toca las palabras en orden; usa ＋ para el inicio de una línea.
      </p>
      <ol className="sequence-bar__lines" aria-label="Acordes de la progresión">
        {groupByLine(progression).map((line) => (
          <li key={line[0].lineIndex} className="sequence-bar__line">
            {line.map(({ chord, position }) => (
              <button
                key={position}
                type="button"
                className="sequence-chip"
                aria-pressed={position === index}
                aria-label={`${formatChord(chord)}, acorde ${position + 1}`}
                onClick={() => onJump(position)}
              >
                {formatChord(chord)}
              </button>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}

function groupByLine(progression) {
  const lines = [];
  progression.forEach((item, position) => {
    const last = lines.at(-1);
    const entry = { ...item, position };
    if (last && last[0].lineIndex === item.lineIndex) last.push(entry);
    else lines.push([entry]);
  });
  return lines;
}
