import { useState } from 'react';
import ChordDiagramDialog from '../../chord-library/components/ChordDiagramDialog.jsx';
import ChordLyrics from '../../songs/components/ChordLyrics.jsx';

/**
 * Lyrics with chords as displayed (transposed); tapping a chord opens its
 * guitar diagram. Used by the song page and the practice screen.
 */
export default function SongLyricsView({ song, display, className = '', style }) {
  const [selectedChord, setSelectedChord] = useState(null);

  return (
    <>
      <ChordLyrics
        sections={song.sections}
        renderChord={display.renderChord}
        onChordSelect={(chord) => setSelectedChord(display.transpose(chord))}
        className={className}
        style={style}
      />
      {selectedChord && <ChordDiagramDialog chord={selectedChord} onClose={() => setSelectedChord(null)} />}
    </>
  );
}
