import { useEffect, useState } from 'react';
import { Link, ScrollRestoration, useParams, useSearchParams } from 'react-router';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import PlaylistNavigation from '../../playlists/components/PlaylistNavigation.jsx';
import { usePlaylist } from '../../playlists/hooks/usePlaylists.js';
import { PLAYLIST_PARAM, practiceInPlaylistPath, songInPlaylistPath } from '../../playlists/utils/playlistNavigation.js';
import SongLoadState from '../../songs/components/SongLoadState.jsx';
import { useSong } from '../../songs/hooks/useSongs.js';
import PracticeToolbar from '../components/PracticeToolbar.jsx';
import TextSizeControl from '../components/TextSizeControl.jsx';
import SongLyricsView from '../components/SongLyricsView.jsx';
import { useAutoScroll } from '../hooks/useAutoScroll.js';
import { useFullscreen } from '../hooks/useFullscreen.js';
import { usePracticeTheme } from '../hooks/usePracticeTheme.js';
import { useSongDisplay } from '../hooks/useSongDisplay.js';
import { useWakeLock } from '../hooks/useWakeLock.js';
import { recordSongOpened } from '../services/recentSongsStore.js';
import { formatSemitones, scrollPixelsPerSecond } from '../utils/practiceSettings.js';
import { formatHymnReference } from '../../songs/utils/formatHymnReference.js';
import { formatSongTitle } from '../../songs/utils/formatSongTitle.js';

/** Dedicated practice screen, styled like sing mode: no app navigation, lyrics and chords first, dark by default. */
export default function PracticePage() {
  const { id } = useParams();
  const songResult = useSong(id);
  const practiceTheme = usePracticeTheme();

  return (
    <div className="practice-page">
      <ScrollRestoration />
      <SongLoadState result={songResult}>{(song) => <Practice key={song.id} song={song} theme={practiceTheme} />}</SongLoadState>
    </div>
  );
}

function Practice({ song, theme }) {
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
  const eyebrow = [formatHymnReference(song), song.artist].filter(Boolean).join(' · ');

  return (
    <>
      <header className="practice-bar">
        <Link to={backTo} className="icon-button" aria-label="Salir de la práctica">
          <Icon name="back" />
        </Link>
        <span className="practice-bar__spacer" />
        {display.ready && <TextSizeControl fontSize={preferences.font_size} onChange={display.updatePreferences} />}
        <button
          type="button"
          className="icon-button"
          aria-label={theme.dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          data-tooltip={theme.dark ? 'Modo claro' : 'Modo oscuro'}
          onClick={theme.toggle}
        >
          <Icon name={theme.dark ? 'sun' : 'moon'} />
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

      {display.preferencesError && (
        <StatusMessage variant="error">No se pudieron cargar tus ajustes de práctica; se usan los predeterminados.</StatusMessage>
      )}

      <main className="practice-page__content">
        <header className="practice-song__header">
          {eyebrow && <p className="practice-song__eyebrow">{eyebrow}</p>}
          <h1 className="practice-song__title">{formatSongTitle(song.title)}</h1>
          <p className="practice-song__keys" aria-label="Tonalidad">
            <span>
              Tono{' '}
              <strong className="practice-song__current" data-testid="practice-key">
                {display.practiceKey ?? (display.semitones === 0 ? 'Original' : `${formatSemitones(display.semitones)} semitonos`)}
                {display.practiceKey && display.semitones !== 0 && ` (${formatSemitones(display.semitones)})`}
              </strong>
            </span>
            {display.originalKey && (
              <span>
                Original <strong>{display.originalKey}</strong>
              </span>
            )}
          </p>
        </header>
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
        />
      )}
    </>
  );
}
