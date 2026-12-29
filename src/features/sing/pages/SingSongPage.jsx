import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import TextSizeControl from '../../practice/components/TextSizeControl.jsx';
import { useFullscreen } from '../../practice/hooks/useFullscreen.js';
import { useWakeLock } from '../../practice/hooks/useWakeLock.js';
import SongLoadState from '../../songs/components/SongLoadState.jsx';
import { useSong } from '../../songs/hooks/useSongs.js';
import { formatHymnReference } from '../../songs/utils/formatHymnReference.js';
import { formatSongTitle } from '../../songs/utils/formatSongTitle.js';
import SingDock from '../components/SingDock.jsx';
import SingLyrics from '../components/SingLyrics.jsx';
import { useReadingBar } from '../hooks/useReadingBar.js';
import { useScrollProgress } from '../hooks/useScrollProgress.js';
import { useSingShortcuts } from '../hooks/useSingShortcuts.js';
import { SING_THEMES, useSingSettings } from '../services/singSettingsStore.js';
import { describeSingSections } from '../utils/singSections.js';
import { SING_ACTIONS, findAdjacentSectionLine, findChorusLine, findSectionLine } from '../utils/singShortcuts.js';

const THEME_COLORS = { [SING_THEMES.DARK]: '#0a0a0a', [SING_THEMES.LIGHT]: '#f6f3ea' };

/** The browser bar matches the lyrics screen while it is open. */
function useThemeColor(color) {
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const previous = meta?.getAttribute('content');
    meta?.setAttribute('content', color);
    return () => {
      if (previous) meta?.setAttribute('content', previous);
    };
  }, [color]);
}

/** Sing mode: only the lyrics, large, for singing or projecting. */
export default function SingSongPage() {
  const { id } = useParams();
  const songResult = useSong(id);
  // Its own light or dark, whatever the app theme is (a class on the page, not the app).
  const theme = useSingSettings((state) => state.theme);
  useThemeColor(THEME_COLORS[theme]);
  useWakeLock(true);

  return (
    <div className={`sing-page sing-page--song theme-${theme}`}>
      <SongLoadState result={songResult}>{(song) => <SingSong key={song.id} song={song} />}</SongLoadState>
    </div>
  );
}

function SingSong({ song }) {
  const location = useLocation();
  const fullscreen = useFullscreen();
  const { fontSize, setFontSize, scrollSpeed, changeScrollSpeed, theme, toggleTheme } = useSingSettings();
  const sections = useMemo(() => describeSingSections(song.sections), [song.sections]);
  const hasLyrics = sections.length > 0;
  const [scrolling, setScrolling] = useState(false);
  // Scrolling by hand pauses the automatic scrolling until Reanudar or play.
  const [pausedByHand, setPausedByHand] = useState(false);
  const progressRef = useRef(null);
  const lyricsRef = useRef(null);
  const barRef = useRef(null);
  useScrollProgress(progressRef);

  const startStop = (value) => {
    setScrolling(value);
    setPausedByHand(false);
  };
  const readingBar = useReadingBar({
    sections,
    playing: scrolling,
    speed: scrollSpeed,
    lyricsRef,
    barRef,
    entry: location.key,
    songId: song.id,
    onEnd: () => startStop(false),
    onManualScroll: () => {
      setScrolling(false);
      setPausedByHand(true);
    },
  });

  const goToLine = (line) => {
    if (line !== null) readingBar.current?.goToLine(line);
  };
  const goToSection = (direction) =>
    goToLine(findAdjacentSectionLine(sections, readingBar.current.getLine(), direction));
  const actions = {
    [SING_ACTIONS.TOGGLE]: () => startStop(!scrolling),
    [SING_ACTIONS.NEXT_LINE]: () => readingBar.current.goToNextLine(1),
    [SING_ACTIONS.PREVIOUS_LINE]: () => readingBar.current.goToNextLine(-1),
    [SING_ACTIONS.NEXT_SECTION]: () => goToSection(1),
    [SING_ACTIONS.PREVIOUS_SECTION]: () => goToSection(-1),
    [SING_ACTIONS.CHORUS]: () => goToLine(findChorusLine(sections, readingBar.current.getLine())),
    [SING_ACTIONS.FASTER]: () => changeScrollSpeed(1),
    [SING_ACTIONS.SLOWER]: () => changeScrollSpeed(-1),
  };
  useSingShortcuts({ enabled: hasLyrics, onAction: (action) => actions[action]() });

  // Back to the search as it was (text and hymnal).
  const backTo = `/cantar${location.state?.search ? `?${location.state.search}` : ''}`;
  const reference = formatHymnReference(song);
  const dark = theme === SING_THEMES.DARK;

  return (
    <div className="sing-stage" style={{ '--sing-scale': fontSize / 100 }}>
      <div className="sing-progress" ref={progressRef} aria-hidden="true" />

      <main>
        <div className={hasLyrics ? 'sing-intro' : undefined}>
          <header className="sing-song-bar">
            <Link to={backTo} className="icon-button" aria-label="Volver a la búsqueda">
              <Icon name="back" />
            </Link>
            <span className="sing-song-bar__spacer" />
            <TextSizeControl
              showSigns
              className="sing-song-bar__size"
              fontSize={fontSize}
              onChange={(update) => setFontSize(update({ font_size: fontSize }).font_size)}
            />
            <button
              type="button"
              className="sing-song-bar__button"
              aria-label={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              onClick={toggleTheme}
            >
              <Icon name={dark ? 'sun' : 'moon'} size={20} />
              <span className="sing-song-bar__text" aria-hidden="true">
                {dark ? 'Claro' : 'Oscuro'}
              </span>
            </button>
            {fullscreen.supported && (
              <button
                type="button"
                className="sing-song-bar__button"
                aria-label={fullscreen.active ? 'Salir de pantalla completa' : 'Pantalla completa'}
                aria-pressed={fullscreen.active}
                onClick={fullscreen.toggle}
              >
                <Icon name={fullscreen.active ? 'shrink' : 'expand'} size={20} />
                <span className="sing-song-bar__text" aria-hidden="true">
                  {fullscreen.active ? 'Salir' : 'Pantalla completa'}
                </span>
              </button>
            )}
          </header>

          <header className="sing-song__header">
            {reference && <p className="sing-song__reference">{reference}</p>}
            <h1 className="sing-song__title">{formatSongTitle(song.title)}</h1>
          </header>
        </div>
        <div className={`sing-song ${hasLyrics ? 'sing-song--prompter' : ''}`}>
          {hasLyrics ? (
            <SingLyrics sections={sections} ref={lyricsRef} />
          ) : (
            <StatusMessage title="Sin letra todavía">Pega la letra desde el modo Guitarra.</StatusMessage>
          )}
        </div>
      </main>

      {hasLyrics && (
        <>
          <div className="sing-focus" ref={barRef} aria-hidden="true" />
          <div className="sing-fade sing-fade--top" aria-hidden="true" />
          <SingDock
            sections={sections}
            onJump={(sectionId) => goToLine(findSectionLine(sections, sectionId))}
            scrolling={scrolling}
            onToggle={() => startStop(!scrolling)}
            speed={scrollSpeed}
            onChangeSpeed={changeScrollSpeed}
            pausedByHand={pausedByHand}
            onResume={() => startStop(true)}
          />
        </>
      )}
    </div>
  );
}
