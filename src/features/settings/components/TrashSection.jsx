import { useState } from 'react';
import { Link } from 'react-router';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import { usePlaylistList } from '../../playlists/hooks/usePlaylists.js';
import { getPlaylistService } from '../../playlists/services/playlistService.js';
import { useDeletedSongs } from '../../songs/hooks/useSongs.js';
import { getSongService } from '../../songs/services/songService.js';
import { formatDateTime } from './backupMessages.js';

export default function TrashSection() {
  const { status, data: songs } = useDeletedSongs();
  const [restoreError, setRestoreError] = useState(null);
  const [restored, setRestored] = useState(null);
  const [purging, setPurging] = useState(null);
  const [purgeState, setPurgeState] = useState({ busy: false, failed: null });

  const purge = async () => {
    setPurgeState({ busy: true, failed: null });
    try {
      await getSongService().purgeSong(purging.id);
      setPurging(null);
      setPurgeState({ busy: false, failed: null });
    } catch (error) {
      console.error(error);
      setPurgeState({ busy: false, failed: purging.title });
      setPurging(null);
    }
  };

  const restore = async (song) => {
    setRestoreError(null);
    try {
      await getSongService().restoreSong(song.id);
      setRestored(song);
    } catch (error) {
      console.error(error);
      setRestoreError(song.title);
    }
  };

  return (
    <section className="settings-section" aria-labelledby="trash-title">
      <h2 id="trash-title" className="settings-section__title">
        Papelera
      </h2>
      <p className="settings-section__text">Las canciones que eliminas quedan aquí y puedes restaurarlas cuando quieras.</p>

      {status === LOAD_STATUS.LOADING && <StatusMessage>Cargando…</StatusMessage>}
      {status === LOAD_STATUS.ERROR && <StatusMessage variant="error">No se pudo abrir la papelera.</StatusMessage>}
      {restoreError && <StatusMessage variant="error">No se pudo restaurar «{restoreError}».</StatusMessage>}
      {purgeState.failed && <StatusMessage variant="error">No se pudo eliminar «{purgeState.failed}».</StatusMessage>}
      {restored && (
        <StatusMessage>
          «{restored.title}» vuelve a estar en tu biblioteca. <Link to={`/songs/${restored.id}`}>Abrir</Link>
        </StatusMessage>
      )}

      {status === LOAD_STATUS.SUCCESS &&
        (songs.length === 0 ? (
          <p className="settings-section__meta">La papelera está vacía.</p>
        ) : (
          <ul className="trash-list" aria-label="Canciones eliminadas">
            {songs.map((song) => (
              <li key={song.id} className="trash-list__item">
                <span className="trash-list__info">
                  <span className="trash-list__title">{song.title}</span>
                  <span className="trash-list__meta">
                    {song.artist ? `${song.artist} · ` : ''}Eliminada el {formatDateTime(song.deleted_at)}
                  </span>
                </span>
                <span className="trash-list__actions">
                  <button type="button" className="button" onClick={() => restore(song)} aria-label={`Restaurar ${song.title}`}>
                    Restaurar
                  </button>
                  <button
                    type="button"
                    className="button button--danger-quiet"
                    onClick={() => setPurging(song)}
                    aria-label={`Eliminar definitivamente ${song.title}`}
                  >
                    Eliminar
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ))}
      <ConfirmDialog
        open={Boolean(purging)}
        title={`¿Eliminar «${purging?.title ?? ''}» para siempre?`}
        description="Se borrará de este y de todos tus dispositivos. No se puede deshacer."
        confirmLabel="Eliminar para siempre"
        destructive
        busy={purgeState.busy}
        onConfirm={purge}
        onCancel={() => setPurging(null)}
      />
      <DeletedPlaylists />
    </section>
  );
}

function DeletedPlaylists() {
  const { status, data } = usePlaylistList({ includeDeleted: true });
  const [message, setMessage] = useState(null);
  const deleted = (data ?? [])
    .filter((playlist) => playlist.deleted_at)
    .sort((a, b) => b.deleted_at.localeCompare(a.deleted_at));

  if (status !== LOAD_STATUS.SUCCESS || (deleted.length === 0 && !message)) return null;

  const restore = async (playlist) => {
    try {
      await getPlaylistService().restorePlaylist(playlist.id);
      setMessage({ ok: true, playlist });
    } catch (error) {
      console.error(error);
      setMessage({ ok: false, playlist });
    }
  };

  return (
    <>
      <h3 className="settings-section__subtitle">Listas eliminadas</h3>
      {message?.ok && (
        <StatusMessage>
          La lista «{message.playlist.name}» vuelve a estar disponible. <Link to={`/playlists/${message.playlist.id}`}>Abrir</Link>
        </StatusMessage>
      )}
      {message && !message.ok && <StatusMessage variant="error">No se pudo restaurar «{message.playlist.name}».</StatusMessage>}
      {deleted.length > 0 && (
        <ul className="trash-list" aria-label="Listas eliminadas">
          {deleted.map((playlist) => (
            <li key={playlist.id} className="trash-list__item">
              <span className="trash-list__info">
                <span className="trash-list__title">{playlist.name}</span>
                <span className="trash-list__meta">Eliminada el {formatDateTime(playlist.deleted_at)}</span>
              </span>
              <button type="button" className="button" onClick={() => restore(playlist)} aria-label={`Restaurar lista ${playlist.name}`}>
                Restaurar
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
