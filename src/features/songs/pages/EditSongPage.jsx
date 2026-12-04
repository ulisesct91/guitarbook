import { useState } from 'react';
import { useParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import SongEditor from '../../song-editor/components/SongEditor.jsx';
import { SAVE_STATUS, useSongSaver } from '../../song-editor/hooks/useSongSaver.js';
import SongLoadState from '../components/SongLoadState.jsx';
import SongMetadataForm from '../components/SongMetadataForm.jsx';
import { useSong, useSongList } from '../hooks/useSongs.js';
import { getCategoryOptions, getHymnalOptions } from '../services/songFilters.js';
import { VersionConflictError } from '../services/songService.js';

// Lyrics typed but not applied yet: waiting for a pause in typing or for chord decisions.
const DRAFT_STATUS = 'draft';

const STATUS_LABELS = {
  [DRAFT_STATUS]: 'Cambios sin guardar',
  [SAVE_STATUS.SAVING]: 'Guardando…',
  [SAVE_STATUS.SAVED]: 'Guardado',
  [SAVE_STATUS.ERROR]: 'Sin guardar',
};

export default function EditSongPage() {
  const { id } = useParams();
  const songResult = useSong(id);

  return (
    <SongLoadState result={songResult}>{(song) => <SongWorkspace key={song.id} song={song} />}</SongLoadState>
  );
}

function SongWorkspace({ song }) {
  const saver = useSongSaver(song);
  const { data: songs = [] } = useSongList();
  const [metadataOpen, setMetadataOpen] = useState(song.sections.length === 0);
  const [draftPending, setDraftPending] = useState(false);
  const status = draftPending && saver.status === SAVE_STATUS.SAVED ? DRAFT_STATUS : saver.status;
  const blocked = saver.hasExternalChange || saver.error instanceof VersionConflictError;

  const saveStatus = (
    <span className={`save-status save-status--${status}`} role="status">
      {status === SAVE_STATUS.SAVED && <Icon name="check" size={14} strokeWidth={2.5} />}
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );

  return (
    <>
      <PageHeader title={song.title} description={song.artist} backTo={`/songs/${song.id}`} backLabel="Ver canción" actions={saveStatus} />

      {blocked && (
        <StatusMessage
          variant="error"
          title="La canción cambió en otra pestaña o dispositivo"
          action={
            <button type="button" className="button" onClick={() => window.location.reload()}>
              Recargar
            </button>
          }
        >
          Para no sobrescribir esos cambios, aquí ya no se guarda nada. Recarga para seguir editando la versión más reciente.
        </StatusMessage>
      )}
      {!blocked && saver.error && (
        <StatusMessage variant="error">
          No se pudo guardar el último cambio. Se volverá a intentar con tu próximo cambio.
        </StatusMessage>
      )}

      <details className="metadata-panel" open={metadataOpen} onToggle={(event) => setMetadataOpen(event.currentTarget.open)}>
        <summary>Datos de la canción</summary>
        <SongMetadataForm
          initialSong={song}
          submitLabel="Guardar datos"
          onSubmit={saver.saveMetadata}
          categoryOptions={getCategoryOptions(songs)}
          hymnalOptions={getHymnalOptions(songs)}
        />
      </details>

      <SongEditor song={song} originalKey={song.original_key} saveContent={saver.saveContent} onDraftPendingChange={setDraftPending} />
    </>
  );
}
