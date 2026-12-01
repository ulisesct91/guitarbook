import { useCallback, useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import Skeleton from '../../../components/ui/Skeleton.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import SongFilters from '../components/SongFilters.jsx';
import SongList from '../components/SongList.jsx';
import { useTagList } from '../../tags/hooks/useTags.js';
import { useLyricsSearchIndex, useSongList } from '../hooks/useSongs.js';
import { getSavedSongFilters, saveSongFilters } from '../services/savedSongFilters.js';
import {
  filterSongs,
  TAG_FILTERS,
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
  // Entering from another section (plain /songs): bring the last filters back,
  // once. Checking on every render would also fire while a first search is
  // being saved, remounting the page and closing the phone keyboard.
  const [pendingRestore, setPendingRestore] = useState(() =>
    searchParams.toString() === '' ? getSavedSongFilters() : '',
  );
  const filters = readFiltersFromParams(searchParams);
  // Filters are saved only when the user changes them, so clearing them sticks.
  const setFilters = useCallback(
    (next) => {
      const params = writeFiltersToParams(next);
      saveSongFilters(params);
      setSearchParams(params, { replace: true });
    },
    [setSearchParams],
  );
  // Merges into the current URL so a search never undoes another filter change.
  const setQuery = useCallback(
    (query) =>
      setSearchParams(
        (current) => {
          const params = writeFiltersToParams({ ...readFiltersFromParams(current), query });
          saveSongFilters(params);
          return params;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  if (pendingRestore) {
    if (searchParams.toString() === '') return <Navigate to={{ search: pendingRestore }} replace />;
    setPendingRestore('');
  }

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
          onFiltersChange={setFilters}
          onQueryChange={setQuery}
        />
      )}
    </>
  );
}

function FilteredSongs({ songs, filters: requested, onFiltersChange, onQueryChange }) {
  const lyricsIndex = useLyricsSearchIndex();
  const tagList = useTagList().data;
  const activeTagIds = useMemo(() => (tagList ? new Set(tagList.map((tag) => tag.id)) : null), [tagList]);
  const tagOptions = [
    { value: TAG_FILTERS.ANY, label: 'Con alguna etiqueta' },
    { value: TAG_FILTERS.NONE, label: 'Sin etiquetas' },
    ...(tagList ?? []).map((tag) => ({ value: tag.id, label: tag.name })),
  ];
  // A tag deleted since the filter was chosen no longer narrows the list.
  const filters =
    activeTagIds && requested.tag && !tagOptions.some((option) => option.value === requested.tag)
      ? { ...requested, tag: '' }
      : requested;
  // filters.query is already debounced by the search field.
  const visibleSongs = sortSongs(filterSongs(songs, filters, lyricsIndex, activeTagIds), filters.sort);
  const lyricsMatch = filters.query.trim() ? (song) => findLyricsMatch(song, filters.query, lyricsIndex) : null;
  return (
    <>
      <SongFilters
        filters={filters}
        onChange={onFiltersChange}
        onQueryChange={onQueryChange}
        tagOptions={tagList?.length ? tagOptions : []}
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
