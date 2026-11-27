import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import Skeleton from '../../../components/ui/Skeleton.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import AddSongsDialog from '../components/AddSongsDialog.jsx';
import PlaylistNameDialog from '../components/PlaylistNameDialog.jsx';
import { usePlaylist } from '../hooks/usePlaylists.js';
import { ENTRY_STATUS, getPlaylistService } from '../services/playlistService.js';
import { showToast } from '../../../store/toastStore.js';
import { formatSongCount, practiceInPlaylistPath, songInPlaylistPath } from '../utils/playlistNavigation.js';

export default function PlaylistPage() {
  const { id } = useParams();
  const result = usePlaylist(id);

  if (result.status === LOAD_STATUS.LOADING) return <Skeleton label="Cargando lista…" rows={4} />;
  if (result.status === LOAD_STATUS.ERROR) {
    return (
      <StatusMessage variant="error" title="No se pudo cargar la lista">
        Recarga la página para intentarlo de nuevo.
      </StatusMessage>
    );
  }
  if (!result.data) {
    return (
      <StatusMessage title="Lista no encontrada" action={<Link to="/playlists">Ver todas las listas</Link>}>
        No existe o fue eliminada.
      </StatusMessage>
    );
  }
  return <PlaylistDetail key={result.data.id} playlist={result.data} />;
}

const DIALOG = Object.freeze({ NONE: null, ADD: 'add', RENAME: 'rename', DELETE: 'delete' });

function PlaylistDetail({ playlist }) {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState(DIALOG.NONE);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState(null);
  const service = getPlaylistService();
  const playable = playlist.entries.filter((entry) => entry.status === ENTRY_STATUS.AVAILABLE);
  const closeDialog = () => setDialog(DIALOG.NONE);

  async function run(action, failure) {
    setActionError(null);
    try {
      await action();
    } catch (error) {
      console.error(error);
      setActionError(failure);
    }
  }

  async function deletePlaylist() {
    setDeleting(true);
    try {
      await service.deletePlaylist(playlist.id);
      navigate('/playlists', { replace: true });
      showToast(`La lista «${playlist.name}» se movió a la papelera`, {
        action: { label: 'Deshacer', onSelect: () => service.restorePlaylist(playlist.id).catch(console.error) },
      });
    } catch (error) {
      console.error(error);
      setDeleting(false);
      closeDialog();
      setActionError('No se pudo eliminar la lista.');
    }
  }

  const actions = (
    <>
      <button type="button" className="button button--primary" onClick={() => setDialog(DIALOG.ADD)}>
        <Icon name="add" size={18} />
        <span>Añadir canciones</span>
      </button>
      <button type="button" className="button" onClick={() => setDialog(DIALOG.RENAME)}>
        <Icon name="edit" size={18} />
        <span>Renombrar</span>
      </button>
      <button type="button" className="button button--danger-quiet" onClick={() => setDialog(DIALOG.DELETE)}>
        <Icon name="trash" size={18} />
        <span>Eliminar</span>
      </button>
    </>
  );

  return (
    <>
      <PageHeader
        title={playlist.name}
        description={formatSongCount(playable.length)}
        backTo="/playlists"
        backLabel="Mis listas"
        actions={actions}
      />

      {actionError && <StatusMessage variant="error">{actionError}</StatusMessage>}

      {playlist.entries.length === 0 ? (
        <EmptyState
          icon="playlists"
          title="La lista está vacía"
          action={
            <button type="button" className="button button--primary" onClick={() => setDialog(DIALOG.ADD)}>
              Elegir canciones
            </button>
          }
        >
          Elige canciones de tu cancionero y ordénalas como vayas a tocarlas.
        </EmptyState>
      ) : (
        <>
          {playable.length > 0 && (
            <Link to={practiceInPlaylistPath(playable[0].songId, playlist.id)} className="button button--primary button--large playlist-start">
              <Icon name="play" size={18} filled />
              <span>Practicar la lista</span>
            </Link>
          )}
          <ol className="playlist-songs" aria-label="Canciones de la lista">
            {playlist.entries.map((entry, index) => (
              <PlaylistEntry
                key={entry.songId}
                entry={entry}
                index={index}
                isLast={index === playlist.entries.length - 1}
                playlistId={playlist.id}
                onMove={(to) => run(() => service.moveSong(playlist.id, entry.songId, to), 'No se pudo mover la canción.')}
                onRemove={() => run(() => service.removeSong(playlist.id, entry.songId), 'No se pudo quitar la canción.')}
              />
            ))}
          </ol>
        </>
      )}

      {dialog === DIALOG.ADD && (
        <AddSongsDialog
          playlistName={playlist.name}
          existingSongIds={playlist.entries.map((entry) => entry.songId)}
          onClose={closeDialog}
          onAdd={async (songIds) => {
            await service.addSongs(playlist.id, songIds);
            closeDialog();
          }}
        />
      )}
      {dialog === DIALOG.RENAME && (
        <PlaylistNameDialog
          title="Renombrar lista"
          initialName={playlist.name}
          submitLabel="Guardar"
          onClose={closeDialog}
          onSubmit={async (name) => {
            await service.renamePlaylist(playlist.id, name);
            closeDialog();
          }}
        />
      )}
      <ConfirmDialog
        open={dialog === DIALOG.DELETE}
        title={`¿Eliminar la lista «${playlist.name}»?`}
        description="Las canciones no se borran. Puedes restaurar la lista desde Ajustes."
        confirmLabel="Eliminar"
        destructive
        busy={deleting}
        onConfirm={deletePlaylist}
        onCancel={closeDialog}
      />
    </>
  );
}

const ENTRY_NOTES = {
  [ENTRY_STATUS.IN_TRASH]: 'En la papelera',
  [ENTRY_STATUS.MISSING]: 'Todavía no está en este dispositivo',
};

function PlaylistEntry({ entry, index, isLast, playlistId, onMove, onRemove }) {
  const title = entry.song?.title ?? 'Canción no disponible';
  const available = entry.status === ENTRY_STATUS.AVAILABLE;

  return (
    <li className={`playlist-songs__item ${available ? '' : 'playlist-songs__item--unavailable'}`}>
      <span className="playlist-songs__number" aria-hidden="true">
        {index + 1}
      </span>
      {available ? (
        <Link to={songInPlaylistPath(entry.songId, playlistId)} className="song-list__link">
          <span className="song-list__title">{title}</span>
          {entry.song.artist && <span className="song-list__artist">{entry.song.artist}</span>}
        </Link>
      ) : (
        <span className="song-list__link">
          <span className="song-list__title">{title}</span>
          <span className="song-list__artist">{ENTRY_NOTES[entry.status]}</span>
        </span>
      )}
      {available && entry.song.original_key && (
        <span className="key-badge" title="Tonalidad original">
          <span className="visually-hidden">Tonalidad </span>
          {entry.song.original_key}
        </span>
      )}
      <span className="playlist-songs__actions">
        <button type="button" className="icon-button" aria-label={`Subir ${title}`} disabled={index === 0} onClick={() => onMove(index - 1)}>
          <Icon name="up" size={20} />
        </button>
        <button type="button" className="icon-button" aria-label={`Bajar ${title}`} disabled={isLast} onClick={() => onMove(index + 1)}>
          <Icon name="down" size={20} />
        </button>
        <button type="button" className="icon-button" aria-label={`Quitar ${title} de la lista`} onClick={onRemove}>
          <Icon name="close" size={20} />
        </button>
      </span>
    </li>
  );
}
