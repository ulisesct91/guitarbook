import { Link } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import Skeleton from '../../../components/ui/Skeleton.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import PlaylistCard from '../../playlists/components/PlaylistCard.jsx';
import { usePlaylistList } from '../../playlists/hooks/usePlaylists.js';
import { practiceInPlaylistPath } from '../../playlists/utils/playlistNavigation.js';
import { useAllSongPreferences } from '../../practice/hooks/useAllSongPreferences.js';
import { useSongDisplay } from '../../practice/hooks/useSongDisplay.js';
import { joinRecentSongs, useRecentSongsStore } from '../../practice/services/recentSongsStore.js';
import { describeSongKeys } from '../../practice/utils/practiceSettings.js';
import SongCard from '../components/SongCard.jsx';
import SongKeyBadge from '../components/SongKeyBadge.jsx';
import SongList from '../components/SongList.jsx';
import { useSong, useSongList } from '../hooks/useSongs.js';
import { getRecentSongs } from '../services/songFilters.js';
import { formatSongTitle } from '../utils/formatSongTitle.js';

const addSongLink = (
  <Link to="/songs/new" className="button button--primary">
    <Icon name="add" size={18} />
    <span>Añadir canción</span>
  </Link>
);

export default function HomePage() {
  const { status, data: songs } = useSongList();

  return (
    <>
      <PageHeader
        title="Tu espacio musical"
        description="Continúa practicando donde te quedaste."
        actions={
          // On computers the sidebar has the same switch.
          <Link to="/cantar" className="button home-sing-switch">
            <Icon name="sing" size={18} />
            <span>Modo cantar</span>
          </Link>
        }
      />
      {status === LOAD_STATUS.LOADING && <Skeleton label="Cargando canciones…" />}
      {status === LOAD_STATUS.ERROR && (
        <StatusMessage variant="error" title="No se pudieron cargar las canciones">
          Recarga la página para intentarlo de nuevo.
        </StatusMessage>
      )}
      {status === LOAD_STATUS.SUCCESS && songs.length === 0 && (
        <EmptyState title="Tu cancionero está vacío" action={addSongLink}>
          Añade tu primera canción: pega la letra y coloca los acordes sobre cada palabra.
        </EmptyState>
      )}
      {status === LOAD_STATUS.SUCCESS && songs.length > 0 && <HomeSections songs={songs} />}
    </>
  );
}

function HomeSections({ songs }) {
  const preferences = useAllSongPreferences();
  const recentEntries = useRecentSongsStore((state) => state.recent);
  const opened = joinRecentSongs(recentEntries, songs);
  const [current, ...others] = opened;
  // Until a few songs were opened on this device, fill in with the latest edited ones.
  const playedRecently = others.length > 0;
  const recent = (playedRecently ? others : getRecentSongs(songs.filter((song) => song.id !== current?.id), 6)).slice(0, 6);
  const favorites = songs.filter((song) => song.is_favorite);

  return (
    <>
      {current && <ContinueCard song={current} preferences={preferences.get(current.id)} />}

      {recent.length > 0 && (
        <section className="page-section" aria-labelledby="home-recent">
          <div className="page-section__header">
            <h2 id="home-recent" className="page-section__title">
              {playedRecently ? 'Tocadas recientemente' : 'Recientes'}
            </h2>
            <Link to="/songs" className="page-section__link">
              Ver todas ({songs.length})
            </Link>
          </div>
          <ul className="card-grid" aria-label="Canciones recientes">
            {recent.map((song) => (
              <li key={song.id}>
                <SongCard song={song} preferences={preferences.get(song.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {favorites.length > 0 && (
        <section className="page-section" aria-labelledby="home-favorites">
          <div className="page-section__header">
            <h2 id="home-favorites" className="page-section__title">
              Favoritas
            </h2>
            <Link to="/songs?favorites=1" className="page-section__link">
              Ver favoritas
            </Link>
          </div>
          <SongList songs={favorites.slice(0, 8)} label="Canciones favoritas" />
        </section>
      )}

      <HomePlaylists />
    </>
  );
}

function ContinueCard({ song, preferences }) {
  return (
    <section className="continue-card" aria-labelledby="continue-title">
      <p className="continue-card__eyebrow">
        <Icon name="clock" size={16} />
        <span>Continuar practicando</span>
      </p>
      <h2 id="continue-title" className="continue-card__title">
        <Link to={`/songs/${song.id}`}>{formatSongTitle(song.title)}</Link>
      </h2>
      {song.artist && <p className="continue-card__artist">{song.artist}</p>}
      <ContinueChords songId={song.id} />
      <div className="continue-card__footer">
        <span className="continue-card__meta">
          <SongKeyBadge keys={describeSongKeys(song.original_key, preferences)} />
          {song.category && <span className="badge">{song.category}</span>}
        </span>
        <Link to={practiceInPlaylistPath(song.id, null)} className="button button--accent">
          <Icon name="play" size={18} filled />
          <span>Continuar</span>
        </Link>
      </div>
    </section>
  );
}

const PREVIEW_CHORD_COUNT = 6;

/** The song's first chords, in the key it is practised in; nothing when it has none yet. */
function ContinueChords({ songId }) {
  const { data: song } = useSong(songId);
  if (!song) return null;
  return <ContinueChordList song={song} />;
}

function ContinueChordList({ song }) {
  const { songChords, ready } = useSongDisplay(song);
  if (!ready || songChords.length === 0) return null;
  const shown = songChords.slice(0, PREVIEW_CHORD_COUNT);
  const more = songChords.length - shown.length;

  return (
    <p className="continue-card__chords">
      <span className="visually-hidden">Acordes: </span>
      {shown.map(({ symbol }) => (
        <span key={symbol} className="continue-card__chord">
          {symbol}
        </span>
      ))}
      {more > 0 && <span className="continue-card__more">+{more}</span>}
    </p>
  );
}

function HomePlaylists() {
  const { status, data: playlists } = usePlaylistList();
  if (status !== LOAD_STATUS.SUCCESS) return null;

  return (
    <section className="page-section" aria-labelledby="home-playlists">
      <div className="page-section__header">
        <h2 id="home-playlists" className="page-section__title">
          Mis listas
        </h2>
        <Link to="/playlists" className="page-section__link">
          {playlists.length > 0 ? 'Ver todas' : 'Crear una lista'}
        </Link>
      </div>
      {playlists.length > 0 ? (
        <ul className="card-grid" aria-label="Mis listas">
          {playlists.slice(0, 4).map((playlist) => (
            <li key={playlist.id}>
              <PlaylistCard playlist={playlist} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="page-section__hint">Agrupa canciones para practicar o tocar en orden: «Alabanzas», «Para aprender»…</p>
      )}
    </section>
  );
}
