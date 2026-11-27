import { useId, useState } from 'react';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import ChordDiagram from '../../chord-library/components/ChordDiagram.jsx';
import ChordDiagramDialog from '../../chord-library/components/ChordDiagramDialog.jsx';
import { useChordIndex } from '../../chord-library/hooks/useChordIndex.js';
import { findVoicings } from '../../chord-library/services/chordLibrary.js';

/**
 * The song's chords (as displayed, i.e. transposed) as tappable tags that
 * open their diagram, plus an expandable grid with the first validated
 * voicing of each. Diagrams load only when the grid is opened.
 */
export default function SongChordsPanel({ chords }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const gridId = useId();
  if (chords.length === 0) return null;

  return (
    <section className="song-chords" aria-label="Acordes de la canción">
      <button
        type="button"
        className="song-chords__toggle"
        aria-expanded={open}
        aria-controls={gridId}
        onClick={() => setOpen((value) => !value)}
      >
        <span>Acordes de la canción ({chords.length})</span>
        <span className="song-chords__toggle-hint">
          {open ? 'Ocultar diagramas' : 'Ver diagramas'}
          <Icon name={open ? 'up' : 'down'} size={14} />
        </span>
      </button>

      {!open && (
        <ul className="song-chords__tags">
          {chords.map(({ symbol, chord }) => (
            <li key={symbol}>
              <button
                type="button"
                className="chord-tag"
                aria-label={`Ver acorde ${symbol}`}
                onClick={() => setSelected(chord)}
              >
                {symbol}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div id={gridId}>{open && <SongChordsList chords={chords} onSelect={setSelected} />}</div>
      {selected && <ChordDiagramDialog chord={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

function SongChordsList({ chords, onSelect }) {
  const library = useChordIndex();
  if (library.status === LOAD_STATUS.LOADING) return <StatusMessage>Cargando diagramas…</StatusMessage>;
  if (library.status === LOAD_STATUS.ERROR) {
    return <StatusMessage variant="error">No se pudieron cargar los diagramas.</StatusMessage>;
  }

  return (
    <ul className="song-chords__list">
      {chords.map(({ symbol, chord }) => {
        const [voicing] = findVoicings(library.data, chord).voicings;
        return (
          <li key={symbol}>
            <button
              type="button"
              className="song-chords__item"
              aria-label={`${symbol}: ver posiciones`}
              onClick={() => onSelect(chord)}
            >
              <span className="song-chords__name">{symbol}</span>
              {voicing ? (
                <ChordDiagram voicing={voicing} name={symbol} size="small" />
              ) : (
                <span className="song-chords__missing">Sin diagrama</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
