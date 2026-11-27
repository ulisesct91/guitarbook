import { useState } from 'react';
import { useNavigate } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import Skeleton from '../../../components/ui/Skeleton.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import PlaylistCard from '../components/PlaylistCard.jsx';
import PlaylistNameDialog from '../components/PlaylistNameDialog.jsx';
import { usePlaylistList } from '../hooks/usePlaylists.js';
import { getPlaylistService } from '../services/playlistService.js';

export default function PlaylistsPage() {
  const { status, data: playlists } = usePlaylistList();
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(null);
  const navigate = useNavigate();

  const newPlaylistButton = (
    <button type="button" className="button button--primary" onClick={() => setCreating(true)}>
      <Icon name="add" size={18} />
      <span>Nueva lista</span>
    </button>
  );

  return (
    <>
      <PageHeader title="Mis listas" description="Tus colecciones para practicar y tocar en orden." actions={newPlaylistButton} />
      {status === LOAD_STATUS.LOADING && <Skeleton label="Cargando listas…" rows={3} />}
      {status === LOAD_STATUS.ERROR && (
        <StatusMessage variant="error" title="No se pudieron cargar las listas">
          Recarga la página para intentarlo de nuevo.
        </StatusMessage>
      )}
      {status === LOAD_STATUS.SUCCESS && playlists.length === 0 && (
        <EmptyState icon="playlists" title="Todavía no tienes listas" action={newPlaylistButton}>
          Agrupa canciones para practicar o tocar en orden: «Para practicar», «Canciones del domingo», «Fáciles»…
        </EmptyState>
      )}
      {status === LOAD_STATUS.SUCCESS && playlists.length > 0 && (
        <ul className="card-grid" aria-label="Listas">
          {playlists.map((playlist) => (
            <li key={playlist.id}>
              <PlaylistCard playlist={playlist} onRename={setRenaming} />
            </li>
          ))}
        </ul>
      )}

      {renaming && (
        <PlaylistNameDialog
          title="Renombrar lista"
          initialName={renaming.name}
          submitLabel="Guardar"
          onClose={() => setRenaming(null)}
          onSubmit={async (name) => {
            await getPlaylistService().renamePlaylist(renaming.id, name);
            setRenaming(null);
          }}
        />
      )}
      {creating && (
        <PlaylistNameDialog
          title="Nueva lista"
          submitLabel="Crear lista"
          onClose={() => setCreating(false)}
          onSubmit={async (name) => {
            const playlist = await getPlaylistService().createPlaylist(name);
            navigate(`/playlists/${playlist.id}`);
          }}
        />
      )}
    </>
  );
}
