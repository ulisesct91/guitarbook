import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { useAsyncAction } from '../../../hooks/useAsyncAction.js';
import { SYNC_STATUS } from '../../../infrastructure/database/db.js';
import PlaylistNavigation from '../../playlists/components/PlaylistNavigation.jsx';
import SongPlaylistsDialog from '../../playlists/components/SongPlaylistsDialog.jsx';
import { usePlaylist } from '../../playlists/hooks/usePlaylists.js';
import { PLAYLIST_PARAM } from '../../playlists/utils/playlistNavigation.js';
import PracticeView from '../../practice/components/PracticeView.jsx';
import FavoriteButton from '../components/FavoriteButton.jsx';
import SongLoadState from '../components/SongLoadState.jsx';
import { getSongErrorMessage } from '../components/songLabels.js';
import { useSong } from '../hooks/useSongs.js';
import { getSongService } from '../services/songService.js';

export default function SongPage() {
  const { id } = useParams();
  const songResult = useSong(id);

  return (
    <SongLoadState result={songResult}>
      {(song) => <SongDetail key={song.id} song={song} />}
    </SongLoadState>
  );
}

function SongDetail({ song }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const playlist = usePlaylist(searchParams.get(PLAYLIST_PARAM)).data ?? null;
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [choosingPlaylists, setChoosingPlaylists] = useState(false);
  const deleteSong = useCallback(async () => {
    await getSongService().deleteSong(song.id);
    navigate('/songs', { replace: true });
  }, [song.id, navigate]);
  const { run: runDelete, pending: deleting, error: deleteError } = useAsyncAction(deleteSong);

  const actions = (
    <>
      <FavoriteButton song={song} />
      <button type="button" className="button" onClick={() => setChoosingPlaylists(true)}>
        <Icon name="playlists" size={18} />
        <span>Listas</span>
      </button>
      <Link to={`/songs/${song.id}/edit`} className="button">
        <Icon name="edit" size={18} />
        <span>Editar</span>
      </Link>
      <button type="button" className="button button--danger-quiet" onClick={() => setConfirmingDelete(true)}>
        <Icon name="trash" size={18} />
        <span>Eliminar</span>
      </button>
    </>
  );

  return (
    <>
      <PageHeader
        title={song.title}
        description={song.artist}
        backTo={playlist ? `/playlists/${playlist.id}` : '/songs'}
        backLabel={playlist ? playlist.name : 'Canciones'}
        actions={actions}
      />

      {deleteError && <StatusMessage variant="error">{getSongErrorMessage(deleteError)}</StatusMessage>}
      {song.sync_status === SYNC_STATUS.CONFLICT && (
        <StatusMessage
          title="Esta canción también cambió en otro dispositivo"
          action={
            <Link to="/settings" className="button">
              Elegir versión
            </Link>
          }
        >
          Ves la versión de este dispositivo. Ninguna se sobrescribe hasta que elijas.
        </StatusMessage>
      )}

      <PracticeView song={song} />
      {playlist && <PlaylistNavigation playlist={playlist} songId={song.id} />}
      {choosingPlaylists && <SongPlaylistsDialog song={song} onClose={() => setChoosingPlaylists(false)} />}

      <ConfirmDialog
        open={confirmingDelete}
        title={`¿Eliminar «${song.title}»?`}
        description="Irá a la papelera; puedes restaurarla desde Ajustes."
        confirmLabel="Eliminar"
        destructive
        busy={deleting}
        onConfirm={async () => {
          await runDelete();
          setConfirmingDelete(false);
        }}
        onCancel={() => setConfirmingDelete(false)}
      />
    </>
  );
}
