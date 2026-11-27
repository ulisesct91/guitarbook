import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { useAsyncAction } from '../../../hooks/useAsyncAction.js';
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
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const deleteSong = useCallback(async () => {
    await getSongService().deleteSong(song.id);
    navigate('/songs', { replace: true });
  }, [song.id, navigate]);
  const { run: runDelete, pending: deleting, error: deleteError } = useAsyncAction(deleteSong);

  const actions = (
    <>
      <FavoriteButton song={song} />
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
      <PageHeader title={song.title} description={song.artist} backTo="/songs" backLabel="Canciones" actions={actions} />

      {deleteError && <StatusMessage variant="error">{getSongErrorMessage(deleteError)}</StatusMessage>}

      <PracticeView song={song} />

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
