import { Link } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import SongList from '../components/SongList.jsx';
import { useSongList } from '../hooks/useSongs.js';
import { getRecentSongs } from '../services/songFilters.js';

export default function HomePage() {
  const { status, data: songs } = useSongList();

  return (
    <>
      <PageHeader title="GuitarBook" description="Toca sin tener que recordar letras ni acordes." />
      {status === LOAD_STATUS.LOADING && <StatusMessage>Cargando canciones…</StatusMessage>}
      {status === LOAD_STATUS.ERROR && (
        <StatusMessage variant="error" title="No se pudieron cargar las canciones">
          Recarga la página para intentarlo de nuevo.
        </StatusMessage>
      )}
      {status === LOAD_STATUS.SUCCESS && songs.length === 0 && (
        <StatusMessage
          title="Tu cancionero está vacío"
          action={
            <Link to="/songs/new" className="button button--primary">
              Añadir la primera canción
            </Link>
          }
        >
          Añade una canción para empezar a practicar.
        </StatusMessage>
      )}
      {status === LOAD_STATUS.SUCCESS && songs.length > 0 && <HomeSections songs={songs} />}
    </>
  );
}

function HomeSections({ songs }) {
  const favorites = songs.filter((song) => song.is_favorite);
  return (
    <>
      {favorites.length > 0 && (
        <section className="page-section" aria-labelledby="home-favorites">
          <h2 id="home-favorites" className="section-title">
            Favoritas
          </h2>
          <SongList songs={favorites} label="Canciones favoritas" />
        </section>
      )}
      <section className="page-section" aria-labelledby="home-recent">
        <h2 id="home-recent" className="section-title">
          Recientes
        </h2>
        <SongList songs={getRecentSongs(songs)} label="Canciones recientes" />
        <Link to="/songs" className="section-link">
          Ver todas las canciones ({songs.length})
        </Link>
      </section>
    </>
  );
}
