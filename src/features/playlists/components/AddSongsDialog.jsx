import { useState } from 'react';
import Icon from '../../../components/ui/Icon.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue.js';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import { useLyricsSearchIndex, useSongList } from '../../songs/hooks/useSongs.js';
import { EMPTY_FILTERS, filterSongs, SEARCH_DEBOUNCE_MS } from '../../songs/services/songFilters.js';
import { formatSongTitle } from '../../songs/utils/formatSongTitle.js';

/** Picks songs from the library to append to a playlist. */
export default function AddSongsDialog({ playlistName, existingSongIds, onAdd, onClose }) {
  const { status, data: songs } = useSongList();
  const lyricsIndex = useLyricsSearchIndex();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
  const [selected, setSelected] = useState([]);
  const [state, setState] = useState({ pending: false, failed: false });
  const existing = new Set(existingSongIds);

  const toggle = (songId) =>
    setSelected((current) => (current.includes(songId) ? current.filter((id) => id !== songId) : [...current, songId]));

  async function add() {
    setState({ pending: true, failed: false });
    try {
      await onAdd(selected);
    } catch (error) {
      console.error(error);
      setState({ pending: false, failed: true });
    }
  }

  const visible = status === LOAD_STATUS.SUCCESS ? filterSongs(songs, { ...EMPTY_FILTERS, query: debouncedQuery }, lyricsIndex) : [];

  return (
    <Modal title={`Añadir canciones a «${playlistName}»`} onClose={onClose} className="add-songs-dialog">
      <label className="search-field">
        <span className="visually-hidden">Buscar por título, artista o letra</span>
        <Icon name="search" size={18} />
        <input
          type="search"
          placeholder="Buscar por título, artista o letra"
          value={query}
          autoFocus
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>

      {status === LOAD_STATUS.LOADING && <StatusMessage>Cargando canciones…</StatusMessage>}
      {status === LOAD_STATUS.ERROR && <StatusMessage variant="error">No se pudieron cargar las canciones.</StatusMessage>}
      {status === LOAD_STATUS.SUCCESS && songs.length === 0 && (
        <StatusMessage title="Tu cancionero está vacío">Crea canciones para añadirlas a la lista.</StatusMessage>
      )}
      {status === LOAD_STATUS.SUCCESS && songs.length > 0 && visible.length === 0 && (
        <StatusMessage>Ninguna canción coincide con la búsqueda.</StatusMessage>
      )}

      {visible.length > 0 && (
        <ul className="pick-list" aria-label="Canciones del cancionero">
          {visible.map((song) => {
            const inPlaylist = existing.has(song.id);
            return (
              <li key={song.id}>
                <label className={`pick-list__item ${inPlaylist ? 'pick-list__item--disabled' : ''}`}>
                  <input
                    type="checkbox"
                    checked={inPlaylist || selected.includes(song.id)}
                    disabled={inPlaylist}
                    onChange={() => toggle(song.id)}
                  />
                  <span className="pick-list__text">
                    <span className="pick-list__title">{formatSongTitle(song.title)}</span>
                    <span className="pick-list__meta">{inPlaylist ? 'Ya está en la lista' : song.artist}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      {state.failed && <StatusMessage variant="error">No se pudieron añadir. Inténtalo de nuevo.</StatusMessage>}
      <div className="modal__actions">
        <button type="button" className="button" onClick={onClose} disabled={state.pending}>
          Cancelar
        </button>
        <button type="button" className="button button--primary" onClick={add} disabled={selected.length === 0 || state.pending}>
          {selected.length > 0 ? `Añadir ${selected.length}` : 'Añadir'}
        </button>
      </div>
    </Modal>
  );
}
