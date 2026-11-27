import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import PlaylistNameDialog from '../components/PlaylistNameDialog.jsx';
import { usePlaylistList } from '../hooks/usePlaylists.js';
import { getPlaylistService } from '../services/playlistService.js';
import { formatSongCount } from '../utils/playlistNavigation.js';

export default function PlaylistsPage() {
  const { status, data: playlists } = usePlaylistList();
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  const newPlaylistButton = (
    <button type="button" className="button button--primary" onClick={() => setCreating(true)}>
      <Icon name="add" size={18} />
      <span>Nueva lista</span>
    </button>
  );

  return (
    <>
      <PageHeader title="Listas" actions={newPlaylistButton} />
      {status === LOAD_STATUS.LOADING && <StatusMessage>Cargando listas…</StatusMessage>}
      {status === LOAD_STATUS.ERROR && (
        <StatusMessage variant="error" title="No se pudieron cargar las listas">
          Recarga la página para intentarlo de nuevo.
        </StatusMessage>
      )}
      {status === LOAD_STATUS.SUCCESS && playlists.length === 0 && (
        <StatusMessage title="Todavía no tienes listas">
          Agrupa canciones para practicar o tocar en orden: «Para practicar», «Canciones del domingo», «Fáciles»…
        </StatusMessage>
      )}
      {status === LOAD_STATUS.SUCCESS && playlists.length > 0 && (
        <ul className="song-list" aria-label="Listas">
          {playlists.map((playlist) => (
            <li key={playlist.id} className="song-list__item">
              <Link to={`/playlists/${playlist.id}`} className="song-list__link">
                <span className="song-list__title">{playlist.name}</span>
                <span className="song-list__artist">{formatSongCount(playlist.songCount)}</span>
              </Link>
            </li>
          ))}
        </ul>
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
