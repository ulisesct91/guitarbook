import { useId, useState } from 'react';
import Modal from '../../../components/ui/Modal.jsx';
import { formatChord, parseChord, tryParseChord } from '../../music-engine/index.js';
import { buildChordSuggestions } from '../utils/chordSuggestions.js';

function describeSuggestion({ symbol, numeral, primary, used }) {
  const parts = [symbol];
  if (numeral) parts.push(`grado ${numeral}`, primary ? 'principal de la tonalidad' : 'de la tonalidad');
  if (used) parts.push('ya en la canción');
  return parts.join(', ');
}

function initialOffset(word, chord) {
  return word && chord ? chord.char_position - word.start : 0;
}

/**
 * Chooses a chord for a word (optionally at a given letter) or for a
 * position without a word anchor. `target`:
 *   { word, chords }   word anchor with the chords already on that word
 *   { chord }          an existing unanchored chord
 *   { charPosition }   a new unanchored chord
 * `keyChords` comes from describeKeyChords; `songChords` are the symbols already in the song.
 */
export default function ChordSelectorDialog({ target, keyChords, songChords, onSave, onRemove, onClose }) {
  const { word } = target;
  const wordChords = target.chords ?? (target.chord ? [target.chord] : []);
  const [editingId, setEditingId] = useState(wordChords[0]?.id ?? null);
  const editing = wordChords.find((chord) => chord.id === editingId) ?? null;
  const [symbol, setSymbol] = useState(editing ? formatChord(editing) : '');
  const [offset, setOffset] = useState(initialOffset(word, editing));
  const inputId = useId();
  const errorId = useId();

  const parsed = symbol.trim() === '' ? null : tryParseChord(symbol);
  const placement = word
    ? { char_position: word.start + offset, anchor_text: word.text, anchor_start: word.start, anchor_end: word.end }
    : {
        char_position: editing ? editing.char_position : target.charPosition,
        anchor_text: null,
        anchor_start: null,
        anchor_end: null,
      };

  const selectChord = (chord) => {
    setEditingId(chord?.id ?? null);
    setSymbol(chord ? formatChord(chord) : '');
    setOffset(initialOffset(word, chord));
  };

  const save = (chordParts) => onSave({ id: editing?.id ?? null, ...chordParts }, placement);

  const title = word ? `Acorde sobre «${word.text}»` : editing ? 'Editar acorde' : 'Acorde al inicio de la línea';
  const suggestions = buildChordSuggestions(songChords, keyChords);

  return (
    <Modal title={title} onClose={onClose} className="chord-dialog">
      <form
        className="chord-dialog__form"
        onSubmit={(event) => {
          event.preventDefault();
          if (parsed?.ok) save(parsed.chord);
        }}
      >
        {word && wordChords.length > 0 && (
          <div className="chord-dialog__group" role="group" aria-label="Acordes en esta palabra">
            {wordChords.map((chord) => (
              <button
                key={chord.id}
                type="button"
                className="chip"
                aria-pressed={chord.id === editingId}
                onClick={() => selectChord(chord)}
              >
                {formatChord(chord)}
              </button>
            ))}
            <button type="button" className="chip" aria-pressed={editingId === null} onClick={() => selectChord(null)}>
              + Otro acorde
            </button>
          </div>
        )}

        {word && word.text.length > 1 && (
          <fieldset className="chord-dialog__letters">
            <legend>Sobre qué letra</legend>
            <div className="letter-picker">
              {Array.from(word.text, (letter, index) => (
                <button
                  key={index}
                  type="button"
                  className="letter-picker__letter"
                  aria-pressed={index === offset}
                  aria-label={`Letra ${index + 1}: ${letter}`}
                  onClick={() => setOffset(index)}
                >
                  {letter}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className="form-field">
          <label htmlFor={inputId}>Acorde</label>
          <input
            id={inputId}
            className="chord-dialog__input"
            value={symbol}
            onChange={(event) => setSymbol(event.target.value)}
            placeholder="Ej.: G, Em, D7, Cmaj7, G/B"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            autoFocus
            aria-invalid={parsed?.ok === false}
            aria-describedby={parsed?.ok === false ? errorId : undefined}
          />
          {parsed?.ok === false && (
            <p id={errorId} className="form-field__error">
              No se reconoce «{symbol.trim()}» como acorde.
            </p>
          )}
        </div>

        {suggestions.length > 0 && (
          <div className="chord-dialog__suggestions" role="group" aria-label="Acordes sugeridos">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.symbol}
                type="button"
                className={`chord-suggestion${suggestion.primary ? ' chord-suggestion--primary' : ''}`}
                aria-label={describeSuggestion(suggestion)}
                onClick={() => save(parseChord(suggestion.symbol))}
              >
                <span className="chord-suggestion__symbol">{suggestion.symbol}</span>
                {suggestion.numeral && <span className="chord-suggestion__numeral">{suggestion.numeral}</span>}
              </button>
            ))}
          </div>
        )}

        <div className="chord-dialog__actions">
          {editing && (
            <button type="button" className="button button--danger-quiet" onClick={() => onRemove(editing)}>
              Quitar acorde
            </button>
          )}
          <span className="chord-dialog__spacer" />
          <button type="button" className="button" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button button--primary" disabled={!parsed?.ok}>
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  );
}
