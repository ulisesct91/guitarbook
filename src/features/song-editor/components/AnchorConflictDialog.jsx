import { useState } from 'react';
import Modal from '../../../components/ui/Modal.jsx';
import { formatChord } from '../../music-engine/index.js';
import { CONFLICT_REASONS, RESOLUTION_KINDS } from '../utils/anchorReconciliation.js';

function describeConflict(conflict) {
  if (conflict.reason === CONFLICT_REASONS.LINE_REMOVED) return `Su línea «${conflict.oldLyrics}» se eliminó.`;
  if (conflict.reason === CONFLICT_REASONS.ANCHOR_CHANGED) return `La palabra «${conflict.chord.anchor_text}» cambió o ya no está.`;
  return 'Su posición en la línea cambió.';
}

function describeOption(option, conflict) {
  switch (option.kind) {
    case RESOLUTION_KINDS.OCCURRENCE: {
      const occurrences = conflict.options.filter((o) => o.kind === RESOLUTION_KINDS.OCCURRENCE);
      const order = occurrences.length > 1 ? ` (${occurrences.indexOf(option) + 1}.ª vez)` : '';
      return `Sobre «${option.word.text}»${order}`;
    }
    case RESOLUTION_KINDS.NEARBY_WORD:
      return `Sobre «${option.word.text}»`;
    case RESOLUTION_KINDS.LINE_START:
      return 'Al inicio de la línea';
    default:
      return 'Eliminar el acorde';
  }
}

function LineWithHighlight({ lyrics, word }) {
  if (!word) return <q>{lyrics || 'línea vacía'}</q>;
  return (
    <q>
      {lyrics.slice(0, word.start)}
      <mark>{lyrics.slice(word.start, word.end)}</mark>
      {lyrics.slice(word.end)}
    </q>
  );
}

/**
 * Asks the user where each chord should go after a lyrics edit made its
 * anchor ambiguous. Nothing is applied until the user confirms.
 */
export default function AnchorConflictDialog({ conflicts, onResolve, onCancel }) {
  const [choices, setChoices] = useState(() => Object.fromEntries(conflicts.map((conflict) => [conflict.id, 0])));

  return (
    <Modal title="Revisa dónde van estos acordes" onClose={onCancel} className="conflict-dialog">
      <p className="modal__description">
        Cambiaste la letra y {conflicts.length === 1 ? 'un acorde ya no tiene' : `${conflicts.length} acordes ya no tienen`} un
        lugar claro. Elige qué hacer con {conflicts.length === 1 ? 'él' : 'cada uno'}.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onResolve(choices);
        }}
      >
        <ul className="conflict-list">
          {conflicts.map((conflict) => (
            <li key={conflict.id} className="conflict-list__item">
              <fieldset>
                <legend>
                  <span className="chord-symbol">{formatChord(conflict.chord)}</span> — {describeConflict(conflict)}
                </legend>
                {conflict.newLyrics !== null && (
                  <p className="conflict-list__line">
                    Ahora: <LineWithHighlight lyrics={conflict.newLyrics} word={conflict.options[choices[conflict.id]]?.word} />
                  </p>
                )}
                {conflict.options.map((option, index) => (
                  <label key={index} className="radio-option">
                    <input
                      type="radio"
                      name={`conflict-${conflict.id}`}
                      checked={choices[conflict.id] === index}
                      onChange={() => setChoices((current) => ({ ...current, [conflict.id]: index }))}
                    />
                    <span>{describeOption(option, conflict)}</span>
                  </label>
                ))}
              </fieldset>
            </li>
          ))}
        </ul>
        <div className="modal__actions">
          <button type="button" className="button" onClick={onCancel}>
            Seguir editando la letra
          </button>
          <button type="submit" className="button button--primary">
            Aplicar
          </button>
        </div>
      </form>
    </Modal>
  );
}
