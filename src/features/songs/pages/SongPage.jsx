import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { useAsyncAction } from '../../../hooks/useAsyncAction.js';
import FavoriteButton from '../components/FavoriteButton.jsx';
import SongLoadState from '../components/SongLoadState.jsx';
import { getSectionLabel, getSongErrorMessage } from '../components/songLabels.js';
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

      <dl className="song-meta">
        <div>
          <dt>Tonalidad original</dt>
          <dd>{song.original_key ?? 'Sin especificar'}</dd>
        </div>
        <div>
          <dt>Categoría</dt>
          <dd>{song.category ?? 'Sin categoría'}</dd>
        </div>
      </dl>

      {deleteError && <StatusMessage variant="error">{getSongErrorMessage(deleteError)}</StatusMessage>}

      <SongContent sections={song.sections} />

      <ConfirmDialog
        open={confirmingDelete}
        title={`¿Eliminar «${song.title}»?`}
        description="La canción dejará de aparecer en tu biblioteca."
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

function SongContent({ sections }) {
  if (sections.length === 0) {
    return <StatusMessage title="Sin letra todavía">Esta canción aún no tiene letra ni acordes.</StatusMessage>;
  }
  return (
    <div className="song-content">
      {sections.map((section) => (
        <section key={section.id} className="song-content__section">
          <h2 className="section-title">{getSectionLabel(section)}</h2>
          {section.lines.map((line) => (
            <p key={line.id} className="song-content__line">
              {line.lyrics || ' '}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
