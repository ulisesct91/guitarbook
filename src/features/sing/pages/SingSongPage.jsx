import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import TextSizeControl from '../../practice/components/TextSizeControl.jsx';
import { useAutoScroll } from '../../practice/hooks/useAutoScroll.js';
import { useFullscreen } from '../../practice/hooks/useFullscreen.js';
import { useWakeLock } from '../../practice/hooks/useWakeLock.js';
import { scrollPixelsPerSecond } from '../../practice/utils/practiceSettings.js';
import SongLoadState from '../../songs/components/SongLoadState.jsx';
import { useSong } from '../../songs/hooks/useSongs.js';
import { formatHymnReference } from '../../songs/utils/formatHymnReference.js';
import { formatSongTitle } from '../../songs/utils/formatSongTitle.js';
import SingLyrics from '../components/SingLyrics.jsx';
import SingScrollBar from '../components/SingScrollBar.jsx';
import { SING_THEMES, useSingSettings } from '../services/singSettingsStore.js';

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
  const [scrolling, setScrolling] = useState(false);
  useAutoScroll({
    active: scrolling,
    pixelsPerSecond: scrollPixelsPerSecond(scrollSpeed, fontSize),
    getScroller: () => document.scrollingElement,
    onEnd: () => setScrolling(false),
  });
  // Back to the search as it was (text and hymnal).
  const backTo = `/cantar${location.state?.search ? `?${location.state.search}` : ''}`;
  const reference = formatHymnReference(song);
  const dark = theme === SING_THEMES.DARK;

  return (
    <>
      <header className="sing-song-bar">
        <Link to={backTo} className="icon-button" aria-label="Volver a la búsqueda">
          <Icon name="back" />
        </Link>
        <span className="sing-song-bar__spacer" />
        <TextSizeControl
          fontSize={fontSize}
          onChange={(update) => setFontSize(update({ font_size: fontSize }).font_size)}
        />
        <button
          type="button"
          className="icon-button"
          aria-label={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          data-tooltip={dark ? 'Modo claro' : 'Modo oscuro'}
          onClick={toggleTheme}
        >
          <Icon name={dark ? 'sun' : 'moon'} />
        </button>
        {fullscreen.supported && (
          <button
            type="button"
            className="icon-button"
            aria-label={fullscreen.active ? 'Salir de pantalla completa' : 'Pantalla completa'}
            aria-pressed={fullscreen.active}
            onClick={fullscreen.toggle}
          >
            <Icon name={fullscreen.active ? 'shrink' : 'expand'} />
          </button>
        )}
      </header>

      <main className="sing-song" style={{ '--sing-scale': fontSize / 100 }}>
        <header className="sing-song__header">
          {reference && <p className="sing-song__reference">{reference}</p>}
          <h1 className="sing-song__title">{formatSongTitle(song.title)}</h1>
        </header>
        {song.sections.length === 0 ? (
          <StatusMessage title="Sin letra todavía">Pega la letra desde el modo Guitarra.</StatusMessage>
        ) : (
          <SingLyrics sections={song.sections} />
        )}
      </main>

      {song.sections.length > 0 && (
        <SingScrollBar
          scrolling={scrolling}
          onToggle={() => setScrolling((value) => !value)}
          speed={scrollSpeed}
          onChangeSpeed={changeScrollSpeed}
        />
      )}
    </>
  );
}
