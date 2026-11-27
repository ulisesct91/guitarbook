import { useState } from 'react';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import { formatChord } from '../../music-engine/index.js';
import { useChordIndex } from '../hooks/useChordIndex.js';
import { VOICING_MATCH, findVoicings } from '../services/chordLibrary.js';
import ChordDiagram from './ChordDiagram.jsx';

/**
 * Validated voicings of a chord. `layout="carousel"` shows one voicing with
 * previous/next buttons (dialogs); `layout="grid"` shows all of them (library).
 * Give it `key={symbol}` so the carousel restarts when the chord changes.
 */
export default function ChordVoicings({ chord, layout = 'carousel' }) {
  const library = useChordIndex();
  const name = formatChord(chord);

  if (library.status === LOAD_STATUS.LOADING) {
    return <StatusMessage>Cargando diagramas…</StatusMessage>;
  }
  if (library.status === LOAD_STATUS.ERROR) {
    return (
      <StatusMessage
        variant="error"
        title="No se pudieron cargar los diagramas"
        action={
          <button type="button" className="button" onClick={library.retry}>
            Reintentar
          </button>
        }
      />
    );
  }

  const { match, voicings } = findVoicings(library.data, chord);
  if (match === VOICING_MATCH.NONE) {
    return <StatusMessage title={`Sin diagrama verificado para ${name}`}>Prueba con una versión más sencilla del acorde.</StatusMessage>;
  }

  const shownName = match === VOICING_MATCH.WITHOUT_BASS ? formatChord({ ...chord, bass: null }) : name;
  const bassNote = match === VOICING_MATCH.WITHOUT_BASS && (
    <p className="chord-voicings__note">
      No hay una posición verificada con {chord.bass} en el bajo. Se muestra {shownName}: añade {chord.bass} como nota más grave.
    </p>
  );

  if (layout === 'grid') {
    return (
      <div className="chord-voicings">
        {bassNote}
        <ul className="chord-voicings__grid">
          {voicings.map((voicing) => (
            <li key={`${voicing.baseFret}-${voicing.frets.join(',')}`} className="chord-voicings__item">
              <ChordDiagram voicing={voicing} name={shownName} />
              <span className="chord-voicings__caption">{describePosition(voicing)}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return <VoicingCarousel voicings={voicings} name={shownName} note={bassNote} />;
}

function VoicingCarousel({ voicings, name, note }) {
  const [index, setIndex] = useState(0);
  const voicing = voicings[index];
  const hasAlternatives = voicings.length > 1;
  const move = (delta) => setIndex((current) => (current + delta + voicings.length) % voicings.length);

  return (
    <div className="chord-voicings chord-voicings--carousel">
      {note}
      <ChordDiagram voicing={voicing} name={name} size="large" />
      <div className="chord-voicings__nav">
        {hasAlternatives && (
          <button type="button" className="icon-button" aria-label="Posición anterior" onClick={() => move(-1)}>
            <Icon name="back" />
          </button>
        )}
        <span className="chord-voicings__caption" aria-live="polite">
          {hasAlternatives && <span className="chord-voicings__count">{`Posición ${index + 1} de ${voicings.length}`}</span>}
          {describePosition(voicing)}
        </span>
        {hasAlternatives && (
          <button type="button" className="icon-button" aria-label="Posición siguiente" onClick={() => move(1)}>
            <span className="icon-flip">
              <Icon name="back" />
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

function describePosition(voicing) {
  return voicing.baseFret === 1 ? 'Primera posición' : `Desde el traste ${voicing.baseFret}`;
}
