import { useEffect, useState } from 'react';
import { Link, ScrollRestoration, useParams, useSearchParams } from 'react-router';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { PRACTICE_THEMES, useAppearanceStore } from '../../../store/appearanceStore.js';
import PlaylistNavigation from '../../playlists/components/PlaylistNavigation.jsx';
import { usePlaylist } from '../../playlists/hooks/usePlaylists.js';
import { PLAYLIST_PARAM, practiceInPlaylistPath, songInPlaylistPath } from '../../playlists/utils/playlistNavigation.js';
import SongLoadState from '../../songs/components/SongLoadState.jsx';
import { useSong } from '../../songs/hooks/useSongs.js';
import PracticeToolbar from '../components/PracticeToolbar.jsx';
import SongLyricsView from '../components/SongLyricsView.jsx';
import { useAutoScroll } from '../hooks/useAutoScroll.js';
import { useFullscreen } from '../hooks/useFullscreen.js';
import { useSongDisplay } from '../hooks/useSongDisplay.js';
import { useWakeLock } from '../hooks/useWakeLock.js';
import { recordSongOpened } from '../services/recentSongsStore.js';
import { formatSemitones, scrollPixelsPerSecond } from '../utils/practiceSettings.js';
import { formatSongTitle } from '../../songs/utils/formatSongTitle.js';

/** Dedicated practice screen: no app navigation, lyrics first, dark by default. */
export default function PracticePage() {
  const { id } = useParams();
  const songResult = useSong(id);
  usePracticeTheme();

  return (
    <div className="practice-page">
      <ScrollRestoration />
      <SongLoadState result={songResult}>{(song) => <Practice key={song.id} song={song} />}</SongLoadState>
    </div>
  );
}

/** The practice screen can use its own (dark) theme regardless of the app theme. */
function usePracticeTheme() {
  const practiceTheme = useAppearanceStore((state) => state.practiceTheme);
  useEffect(() => {
    if (practiceTheme !== PRACTICE_THEMES.DARK) return undefined;
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const previousColor = meta?.getAttribute('content');
    root.classList.add('theme-dark');
    meta?.setAttribute('content', '#121814');
    return () => {
      root.classList.remove('theme-dark');
      if (previousColor) meta?.setAttribute('content', previousColor);
    };
  }, [practiceTheme]);
}

function Practice({ song }) {
  const [searchParams] = useSearchParams();
  const playlistId = searchParams.get(PLAYLIST_PARAM);
  const playlist = usePlaylist(playlistId).data ?? null;
  const display = useSongDisplay(song);
  const fullscreen = useFullscreen();
  const [scrolling, setScrolling] = useState(false);
  const { preferences } = display;

  useEffect(() => recordSongOpened(song.id), [song.id]);
  useWakeLock(true);
  useAutoScroll({
    active: scrolling,
    pixelsPerSecond: scrollPixelsPerSecond(preferences.scroll_speed, preferences.font_size),
    getScroller: () => document.scrollingElement,
    onEnd: () => setScrolling(false),
  });

  const backTo = playlistId ? songInPlaylistPath(song.id, playlistId) : `/songs/${song.id}`;

  return (
    <>
      <header className="practice-header">
        <Link to={backTo} className="icon-button practice-header__exit" aria-label="Salir de la práctica">
          <Icon name="back" />
        </Link>
        <div className="practice-header__title">
          <h1>{formatSongTitle(song.title)}</h1>
          {song.artist && <p>{song.artist}</p>}
        </div>
        <p className="practice-header__keys" aria-label="Tonalidad">
          {display.originalKey && (
            <span>
              Original <strong>{display.originalKey}</strong>
            </span>
          )}
          <span>
            Tocando{' '}
            <strong className="practice-header__current" data-testid="practice-key">
              {display.practiceKey ?? (display.semitones === 0 ? 'Original' : `${formatSemitones(display.semitones)} semitonos`)}
              {display.practiceKey && display.semitones !== 0 && ` (${formatSemitones(display.semitones)})`}
            </strong>
          </span>
        </p>
      </header>

      {display.preferencesError && (
        <StatusMessage variant="error">No se pudieron cargar tus ajustes de práctica; se usan los predeterminados.</StatusMessage>
      )}

      <main className="practice-page__content">
        {song.sections.length === 0 ? (
          <StatusMessage title="Sin letra todavía">Usa «Editar» en la canción para pegar la letra y poner los acordes.</StatusMessage>
        ) : (
          display.ready && (
            <SongLyricsView
              song={song}
              display={display}
              className="practice__lyrics"
              style={{ '--lyrics-scale': preferences.font_size / 100 }}
            />
          )
        )}
        {playlist && (
          <PlaylistNavigation
            playlist={playlist}
            songId={song.id}
            pathFor={(songId) => practiceInPlaylistPath(songId, playlist.id)}
          />
        )}
      </main>

      {display.ready && (
        <PracticeToolbar
          preferences={preferences}
          practiceKey={display.practiceKey}
          originalKey={display.originalKey}
          onChange={display.updatePreferences}
          scrolling={scrolling}
          onToggleScroll={() => setScrolling((value) => !value)}
          fullscreen={fullscreen}
        />
      )}
    </>
  );
}
