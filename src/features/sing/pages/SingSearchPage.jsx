import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import Skeleton from '../../../components/ui/Skeleton.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import FilterSelect from '../../songs/components/FilterSelect.jsx';
import SongSearchField from '../../songs/components/SongSearchField.jsx';
import { useLyricsSearchIndex, useSongList } from '../../songs/hooks/useSongs.js';
import { findLyricsMatch, getHymnalOptions } from '../../songs/services/songFilters.js';
import { formatSongTitle } from '../../songs/utils/formatSongTitle.js';
import { searchHymns } from '../utils/hymnSearch.js';
import SingModeBar from '../components/SingModeBar.jsx';

const PREVIEW_LINES = 2;

/** The first lines of a song, or the line that matched the search. */
function previewLines(song, query, lyricsIndex) {
  const match = query.trim() ? findLyricsMatch(song, query, lyricsIndex) : null;
  if (match) return [match];
  return (lyricsIndex?.get(song.id)?.lines ?? [])
    .map((line) => line.lyrics.trim())
    .filter(Boolean)
    .slice(0, PREVIEW_LINES);
}

/** Sing mode: find a hymn by title, lyrics or number. */
export default function SingSearchPage() {
  const { status, data: songs } = useSongList();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') ?? '';
  const hymnal = searchParams.get('himnario') ?? '';

  const setParam = useCallback(
    (name, value) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set(name, value);
          else next.delete(name);
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );
  const setQuery = useCallback((value) => setParam('q', value), [setParam]);

  return (
    <div className="sing-page">
      <SingModeBar />
      <main className="sing-search">
        <h1 className="sing-search__title">Himnario</h1>
        {status === LOAD_STATUS.LOADING && <Skeleton label="Cargando himnos…" />}
        {status === LOAD_STATUS.ERROR && (
          <StatusMessage variant="error" title="No se pudieron cargar las canciones">
            Recarga la página para intentarlo de nuevo.
          </StatusMessage>
        )}
        {status === LOAD_STATUS.SUCCESS && songs.length === 0 && (
          <EmptyState title="Todavía no hay canciones">Añade canciones desde el modo Guitarra.</EmptyState>
        )}
        {status === LOAD_STATUS.SUCCESS && songs.length > 0 && (
          <HymnResults
            songs={songs}
            query={query}
            hymnal={hymnal}
            onQueryChange={setQuery}
            onHymnalChange={(value) => setParam('himnario', value)}
            search={searchParams.toString()}
          />
        )}
      </main>
    </div>
  );
}

function HymnResults({ songs, query, hymnal, onQueryChange, onHymnalChange, search }) {
  const lyricsIndex = useLyricsSearchIndex();
  const hymnals = getHymnalOptions(songs);
  const results = searchHymns(songs, { query, hymnal }, lyricsIndex);

  return (
    <>
      <div className="sing-search__controls" role="search">
        <SongSearchField value={query} onSearch={onQueryChange} label="Buscar por título, letra o número" />
        {hymnals.length > 0 && (
          <div className="song-filters__row">
            <FilterSelect
              label="Himnario"
              icon="songs"
              placeholder="Todos los himnarios"
              value={hymnal}
              options={hymnals.map((name) => ({ value: name, label: name }))}
              onChange={onHymnalChange}
            />
          </div>
        )}
      </div>
      <p className="result-count" role="status">
        {results.length === songs.length
          ? `${songs.length} ${songs.length === 1 ? 'canción' : 'canciones'}`
          : `${results.length} de ${songs.length} canciones`}
      </p>
      {results.length === 0 ? (
        <EmptyState icon="search" title="Sin resultados">
          Prueba con otra palabra de la letra o con el número del himno.
        </EmptyState>
      ) : (
        <ul className="hymn-list" aria-label="Himnos">
          {results.map((song) => (
            <li key={song.id}>
              <HymnCard song={song} lines={previewLines(song, query, lyricsIndex)} search={search} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function HymnCard({ song, lines, search }) {
  const hasNumber = song.hymn_number != null;
  return (
    <Link to={`/cantar/${song.id}`} state={{ search }} className="hymn-card">
      <span className={`hymn-card__number ${hasNumber ? '' : 'hymn-card__number--empty'}`} aria-hidden={!hasNumber}>
        {hasNumber ? (
          <>
            <span className="visually-hidden">Número </span>
            {song.hymn_number}
          </>
        ) : (
          <Icon name="sing" size={20} />
        )}
      </span>
      <span className="hymn-card__body">
        <span className="hymn-card__title">{formatSongTitle(song.title)}</span>
        {lines.length > 0 && (
          <span className="hymn-card__preview">
            {lines.map((line, index) => (
              <span key={index} className="hymn-card__line">
                {line}
              </span>
            ))}
          </span>
        )}
        {song.hymnal && <span className="hymn-card__hymnal">{song.hymnal}</span>}
      </span>
      <Icon name="forward" size={18} />
    </Link>
  );
}
