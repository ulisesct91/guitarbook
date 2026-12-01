import { useCallback, useState } from 'react';
import Modal from '../../../components/ui/Modal.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { useAsyncAction } from '../../../hooks/useAsyncAction.js';
import { CONFLICT_RESOLUTIONS, getBackupService } from '../services/backupService.js';
import { formatDateTime, getBackupErrorMessage } from './backupMessages.js';

const RESOLUTION_OPTIONS = [
  {
    value: CONFLICT_RESOLUTIONS.KEEP_LOCAL,
    label: 'Conservar las de este dispositivo',
    hint: 'Las canciones de la copia que son distintas se ignoran.',
  },
  {
    value: CONFLICT_RESOLUTIONS.KEEP_BOTH,
    label: 'Guardar ambas',
    hint: 'La versión de la copia se añade como otra canción, «(copia)».',
  },
  {
    value: CONFLICT_RESOLUTIONS.USE_BACKUP,
    label: 'Reemplazar con las de la copia',
    hint: 'Se pierden los cambios hechos en este dispositivo en esas canciones.',
  },
];

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

export default function RestoreBackupDialog({ backup, preview, onCancel, onRestored }) {
  const [resolution, setResolution] = useState(CONFLICT_RESOLUTIONS.KEEP_LOCAL);
  const restore = useCallback(
    () => getBackupService().importBackup(backup, { conflictResolution: resolution }),
    [backup, resolution],
  );
  const { run, pending, error } = useAsyncAction(restore);
  const { added, unchanged, conflicts, newPlaylists, newTags } = preview;
  const nothingToDo = added.length === 0 && conflicts.length === 0 && newPlaylists === 0 && newTags === 0;

  return (
    <Modal title="Restaurar copia de seguridad" onClose={pending ? () => {} : onCancel}>
      {preview.exportedAt && <p className="modal__description">Copia del {formatDateTime(preview.exportedAt)}.</p>}

      <ul className="restore-summary">
        {(added.length > 0 || nothingToDo) && (
          <li>
            {plural(added.length, 'canción nueva', 'canciones nuevas')} se {added.length === 1 ? 'añadirá' : 'añadirán'}.
          </li>
        )}
        {unchanged.length > 0 && <li>{plural(unchanged.length, 'canción ya está', 'canciones ya están')} al día.</li>}
        {conflicts.length > 0 && (
          <li>
            <strong>{plural(conflicts.length, 'canción es distinta', 'canciones son distintas')}</strong> a la de este
            dispositivo.
          </li>
        )}
        {newPlaylists > 0 && <li>{plural(newPlaylists, 'lista nueva', 'listas nuevas')} se añadirán.</li>}
        {newTags > 0 && <li>{plural(newTags, 'etiqueta nueva', 'etiquetas nuevas')} se añadirán.</li>}
      </ul>

      {conflicts.length > 0 && (
        <fieldset className="restore-conflicts">
          <legend>¿Qué hago con las canciones distintas?</legend>
          <ul className="restore-conflicts__titles">
            {conflicts.map((conflict) => (
              <li key={conflict.id}>
                {conflict.localTitle}
                {conflict.localTitle !== conflict.title && ` (en la copia: «${conflict.title}»)`}
              </li>
            ))}
          </ul>
          {RESOLUTION_OPTIONS.map((option) => (
            <label key={option.value} className="radio-option">
              <input
                type="radio"
                name="conflict-resolution"
                value={option.value}
                checked={resolution === option.value}
                onChange={() => setResolution(option.value)}
              />
              <span>
                <span className="radio-option__label">{option.label}</span>
                <span className="radio-option__hint">{option.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}

      {error && <StatusMessage variant="error">{getBackupErrorMessage(error)}</StatusMessage>}

      <div className="modal__actions">
        <button type="button" className="button" disabled={pending} onClick={onCancel}>
          Cancelar
        </button>
        <button
          type="button"
          className="button button--primary"
          disabled={pending || nothingToDo}
          onClick={async () => {
            const summary = await run();
            if (summary) onRestored(summary);
          }}
        >
          {pending ? 'Restaurando…' : 'Restaurar'}
        </button>
      </div>
    </Modal>
  );
}
