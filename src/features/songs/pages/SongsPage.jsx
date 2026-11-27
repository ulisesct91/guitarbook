import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import Skeleton from '../../../components/ui/Skeleton.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import SongFilters from '../components/SongFilters.jsx';
import SongList from '../components/SongList.jsx';
import { useLyricsSearchIndex, useSongList } from '../hooks/useSongs.js';
import {
  filterSongs,
  findLyricsMatch,
  getCategoryOptions,
  getKeyOptions,
  readFiltersFromParams,
  SORT_ORDERS,
  sortSongs,
  writeFiltersToParams,
} from '../services/songFilters.js';

export default function SongsPage() {
  const { status, data: songs } = useSongList();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFiltersFromParams(searchParams);
  // Merges into the current URL so a search never undoes another filter change.
  const setQuery = useCallback(
    (query) =>
      setSearchParams((current) => writeFiltersToParams({ ...readFiltersFromParams(current), query }), { replace: true }),
    [setSearchParams],
  );

  const newSongLink = (
    <Link to="/songs/new" className="button button--primary">
      <Icon name="add" size={18} />
      <span>Añadir canción</span>
    </Link>
  );

  return (
    <>
      {/* On mobile the bottom bar's "+" already adds songs. */}
      <PageHeader title="Mis canciones" />
      {status === LOAD_STATUS.LOADING && <Skeleton label="Cargando canciones…" />}
      {status === LOAD_STATUS.ERROR && (
        <StatusMessage variant="error" title="No se pudieron cargar las canciones">
          Recarga la página para intentarlo de nuevo.
        </StatusMessage>
      )}
      {status === LOAD_STATUS.SUCCESS && songs.length === 0 && (
        <EmptyState title="Todavía no hay canciones" action={newSongLink}>
          Pega la letra de una canción y coloca los acordes sobre cada palabra.
        </EmptyState>
      )}
      {status === LOAD_STATUS.SUCCESS && songs.length > 0 && (
        <FilteredSongs
          songs={songs}
          filters={filters}
          onFiltersChange={(next) => setSearchParams(writeFiltersToParams(next), { replace: true })}
          onQueryChange={setQuery}
        />
      )}
    </>
  );
}

function FilteredSongs({ songs, filters, onFiltersChange, onQueryChange }) {
  const lyricsIndex = useLyricsSearchIndex();
  // filters.query is already debounced by the search field.
  const visibleSongs = sortSongs(filterSongs(songs, filters, lyricsIndex), filters.sort);
  const lyricsMatch = filters.query.trim() ? (song) => findLyricsMatch(song, filters.query, lyricsIndex) : null;
  return (
    <>
      <SongFilters
        filters={filters}
        onChange={onFiltersChange}
        onQueryChange={onQueryChange}
        categoryOptions={getCategoryOptions(songs)}
        keyOptions={getKeyOptions(songs)}
      />
      <p className="result-count" role="status">
        {visibleSongs.length === songs.length
          ? `${songs.length} ${songs.length === 1 ? 'canción' : 'canciones'}`
          : `${visibleSongs.length} de ${songs.length} canciones`}
      </p>
      {visibleSongs.length > 0 ? (
        <SongList
          songs={visibleSongs}
          label="Canciones"
          lyricsMatch={lyricsMatch}
          groupByInitial={filters.sort === SORT_ORDERS.TITLE}
        />
      ) : (
        <EmptyState icon="search" title="Sin resultados">
          Ninguna canción coincide con la búsqueda o los filtros.
        </EmptyState>
      )}
    </>
  );
}
