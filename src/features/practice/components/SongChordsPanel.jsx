import { useState } from 'react';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import ChordDiagram from '../../chord-library/components/ChordDiagram.jsx';
import ChordDiagramDialog from '../../chord-library/components/ChordDiagramDialog.jsx';
import { useChordIndex } from '../../chord-library/hooks/useChordIndex.js';
import { findVoicings } from '../../chord-library/services/chordLibrary.js';

/**
 * Collapsible overview of the song's chords (as displayed, i.e. transposed)
 * with their first validated voicing. Diagrams load only when it is opened.
 */
export default function SongChordsPanel({ chords }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  if (chords.length === 0) return null;

  return (
    <details className="song-chords" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="song-chords__summary">
        <span>Acordes de la canción ({chords.length})</span>
        <span className="song-chords__preview" aria-hidden="true">
          {chords.slice(0, 8).map(({ symbol }) => (
            <span key={symbol} className="chord-symbol">
              {symbol}
            </span>
          ))}
        </span>
      </summary>
      {open && <SongChordsList chords={chords} onSelect={setSelected} />}
      {selected && <ChordDiagramDialog chord={selected} onClose={() => setSelected(null)} />}
    </details>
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
