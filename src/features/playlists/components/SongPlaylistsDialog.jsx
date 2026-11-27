import { useState } from 'react';
import Modal from '../../../components/ui/Modal.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import { usePlaylistIdsForSong, usePlaylistList } from '../hooks/usePlaylists.js';
import { getPlaylistService, InvalidPlaylistNameError, PLAYLIST_NAME_MAX_LENGTH } from '../services/playlistService.js';

/** From a song: choose which playlists it belongs to, or create a new one with it. */
export default function SongPlaylistsDialog({ song, onClose }) {
  const playlists = usePlaylistList();
  const membership = usePlaylistIdsForSong(song.id);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  // Checkboxes respond at once; the choice applies until the stored data catches up.
  const [optimistic, setOptimistic] = useState({ basis: null, checked: new Map() });
  const containing = new Set(membership.data ?? []);
  const isChecked = (playlistId) =>
    optimistic.basis === membership.data && optimistic.checked.has(playlistId)
      ? optimistic.checked.get(playlistId)
      : containing.has(playlistId);

  async function run(action, failure) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      if (!(caught instanceof InvalidPlaylistNameError)) console.error(caught);
      setError(caught instanceof InvalidPlaylistNameError ? 'Escribe un nombre para la lista.' : failure);
    } finally {
      setBusy(false);
    }
  }

  const toggle = (playlist) => {
    const add = !isChecked(playlist.id);
    setOptimistic({ basis: membership.data, checked: new Map(optimistic.checked).set(playlist.id, add) });
    return run(async () => {
      try {
        if (add) await getPlaylistService().addSongs(playlist.id, [song.id]);
        else await getPlaylistService().removeSong(playlist.id, song.id);
      } catch (error) {
        setOptimistic({ basis: null, checked: new Map() });
        throw error;
      }
    }, 'No se pudo cambiar la lista. Inténtalo de nuevo.');
  };

  const create = (event) => {
    event.preventDefault();
    run(async () => {
      await getPlaylistService().createPlaylist(newName, [song.id]);
      setNewName('');
    }, 'No se pudo crear la lista. Inténtalo de nuevo.');
  };

  const ready = playlists.status === LOAD_STATUS.SUCCESS && membership.status === LOAD_STATUS.SUCCESS;

  return (
    <Modal title={`Listas con «${song.title}»`} onClose={onClose}>
      {(playlists.status === LOAD_STATUS.ERROR || membership.status === LOAD_STATUS.ERROR) && (
        <StatusMessage variant="error">No se pudieron cargar las listas.</StatusMessage>
      )}
      {ready && playlists.data.length === 0 && <p className="modal__description">Todavía no tienes listas. Crea la primera:</p>}
      {ready && playlists.data.length > 0 && (
        <ul className="pick-list" aria-label="Tus listas">
          {playlists.data.map((playlist) => (
            <li key={playlist.id}>
              <label className="pick-list__item">
                <input type="checkbox" checked={isChecked(playlist.id)} onChange={() => toggle(playlist)} />
                <span className="pick-list__text">
                  <span className="pick-list__title">{playlist.name}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}

      <form className="inline-form" onSubmit={create} noValidate>
        <label className="visually-hidden" htmlFor="new-playlist-name">
          Nombre de la nueva lista
        </label>
        <input
          id="new-playlist-name"
          className="inline-form__input"
          value={newName}
          maxLength={PLAYLIST_NAME_MAX_LENGTH}
          placeholder="Nueva lista"
          autoComplete="off"
          onChange={(event) => setNewName(event.target.value)}
        />
        <button type="submit" className="button" disabled={busy}>
          Crear y añadir
        </button>
      </form>

      {error && <StatusMessage variant="error">{error}</StatusMessage>}
      <div className="modal__actions">
        <button type="button" className="button button--primary" onClick={onClose}>
          Listo
        </button>
      </div>
    </Modal>
  );
}
