import { Link, useSearchParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import SongFilters from '../components/SongFilters.jsx';
import SongList from '../components/SongList.jsx';
import { useSongList } from '../hooks/useSongs.js';
import {
  filterSongs,
  getCategoryOptions,
  getKeyOptions,
  readFiltersFromParams,
  writeFiltersToParams,
} from '../services/songFilters.js';

export default function SongsPage() {
  const { status, data: songs } = useSongList();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFiltersFromParams(searchParams);

  const newSongLink = (
    <Link to="/songs/new" className="button button--primary">
      <Icon name="add" size={18} />
      <span>Nueva canción</span>
    </Link>
  );

  return (
    <>
      <PageHeader title="Canciones" actions={newSongLink} />
      {status === LOAD_STATUS.LOADING && <StatusMessage>Cargando canciones…</StatusMessage>}
      {status === LOAD_STATUS.ERROR && (
        <StatusMessage variant="error" title="No se pudieron cargar las canciones">
          Recarga la página para intentarlo de nuevo.
        </StatusMessage>
      )}
      {status === LOAD_STATUS.SUCCESS && songs.length === 0 && (
        <StatusMessage title="Todavía no hay canciones">Crea una con «Nueva canción».</StatusMessage>
      )}
      {status === LOAD_STATUS.SUCCESS && songs.length > 0 && (
        <FilteredSongs
          songs={songs}
          filters={filters}
          onFiltersChange={(next) => setSearchParams(writeFiltersToParams(next), { replace: true })}
        />
      )}
    </>
  );
}

function FilteredSongs({ songs, filters, onFiltersChange }) {
  const visibleSongs = filterSongs(songs, filters);
  return (
    <>
      <SongFilters
        filters={filters}
        onChange={onFiltersChange}
        categoryOptions={getCategoryOptions(songs)}
        keyOptions={getKeyOptions(songs)}
      />
      <p className="result-count" role="status">
        {visibleSongs.length === songs.length
          ? `${songs.length} ${songs.length === 1 ? 'canción' : 'canciones'}`
          : `${visibleSongs.length} de ${songs.length} canciones`}
      </p>
      {visibleSongs.length > 0 ? (
        <SongList songs={visibleSongs} label="Canciones" />
      ) : (
        <StatusMessage title="Sin resultados">Ninguna canción coincide con los filtros.</StatusMessage>
      )}
    </>
  );
}
