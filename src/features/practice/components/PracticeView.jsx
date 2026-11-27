import { useMemo, useRef, useState } from 'react';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import { createChordTransposer, formatChord, isValidKey } from '../../music-engine/index.js';
import ChordDiagramDialog from '../../chord-library/components/ChordDiagramDialog.jsx';
import ChordLyrics from '../../songs/components/ChordLyrics.jsx';
import { useAutoScroll } from '../hooks/useAutoScroll.js';
import { useFocusMode } from '../hooks/useFocusMode.js';
import { useSongPreferences } from '../hooks/useSongPreferences.js';
import { useWakeLock } from '../hooks/useWakeLock.js';
import { DEFAULT_PREFERENCES, formatSemitones, getPracticeKey, scrollPixelsPerSecond } from '../utils/practiceSettings.js';
import { collectSongChords } from '../utils/songChords.js';
import PracticeToolbar from './PracticeToolbar.jsx';
import SongChordsPanel from './SongChordsPanel.jsx';

export default function PracticeView({ song }) {
  const preferencesResult = useSongPreferences(song.id);
  const preferences = preferencesResult.data ?? DEFAULT_PREFERENCES;
  const rootRef = useRef(null);
  const focus = useFocusMode(rootRef);
  const [scrolling, setScrolling] = useState(false);
  const [selectedChord, setSelectedChord] = useState(null);

  const originalKey = isValidKey(song.original_key) ? song.original_key : null;
  const { transpose_semitones: semitones, notation, font_size: fontSize, scroll_speed: scrollSpeed } = preferences;
  const practiceKey = getPracticeKey(originalKey, semitones, notation);

  // Chords are transposed only for display; the stored chords never change.
  const transpose = useMemo(
    () => createChordTransposer(semitones, { originalKey, notation }),
    [semitones, originalKey, notation],
  );
  const renderChord = useMemo(() => (chord) => formatChord(transpose(chord)), [transpose]);
  const songChords = useMemo(() => collectSongChords(song.sections, transpose), [song.sections, transpose]);

  useWakeLock(scrolling || focus.focused);
  useAutoScroll({
    active: scrolling,
    pixelsPerSecond: scrollPixelsPerSecond(scrollSpeed, fontSize),
    getScroller: () => (focus.focused ? rootRef.current : document.scrollingElement),
    onEnd: () => setScrolling(false),
  });

  if (song.sections.length === 0) {
    return (
      <>
        <dl className="song-meta">
          <div>
            <dt>Tonalidad original</dt>
            <dd>{originalKey ?? 'Sin especificar'}</dd>
          </div>
          {song.category && (
            <div>
              <dt>Categoría</dt>
              <dd>{song.category}</dd>
            </div>
          )}
        </dl>
        <StatusMessage title="Sin letra todavía">Usa «Editar» para pegar la letra y poner los acordes.</StatusMessage>
      </>
    );
  }
  // Wait for the stored transposition so the song never flashes in the wrong key.
  if (preferencesResult.status === LOAD_STATUS.LOADING) return null;

  return (
    <div ref={rootRef} className={`practice ${focus.focused ? 'practice--focus' : ''}`}>
      {focus.focused && (
        <div className="practice__focus-header">
          <p className="practice__focus-title">
            {song.title}
            {song.artist && <span> · {song.artist}</span>}
          </p>
        </div>
      )}

      {preferencesResult.status === LOAD_STATUS.ERROR && (
        <StatusMessage variant="error">No se pudieron cargar tus ajustes de práctica; se usan los predeterminados.</StatusMessage>
      )}

      <dl className="song-meta">
        <div>
          <dt>Tonalidad original</dt>
          <dd>{originalKey ?? 'Sin especificar'}</dd>
        </div>
        <div>
          <dt>Tocando en</dt>
          <dd data-testid="practice-key">
            {practiceKey ?? (semitones === 0 ? 'Original' : `${formatSemitones(semitones)} semitonos`)}
            {practiceKey && semitones !== 0 && <span className="song-meta__offset"> ({formatSemitones(semitones)})</span>}
          </dd>
        </div>
        {song.category && !focus.focused && (
          <div>
            <dt>Categoría</dt>
            <dd>{song.category}</dd>
          </div>
        )}
      </dl>

      {!focus.focused && <SongChordsPanel chords={songChords} onSelect={setSelectedChord} />}

      <ChordLyrics
        sections={song.sections}
        renderChord={renderChord}
        onChordSelect={(chord) => setSelectedChord(transpose(chord))}
        className="practice__lyrics"
        style={{ '--lyrics-scale': fontSize / 100 }}
      />

      <PracticeToolbar
        preferences={preferences}
        practiceKey={practiceKey}
        originalKey={originalKey}
        onChange={preferencesResult.update}
        scrolling={scrolling}
        onToggleScroll={() => setScrolling((value) => !value)}
        focused={focus.focused}
        onToggleFocus={focus.focused ? focus.exit : focus.enter}
      />

      {selectedChord && <ChordDiagramDialog chord={selectedChord} onClose={() => setSelectedChord(null)} />}
    </div>
  );
}
