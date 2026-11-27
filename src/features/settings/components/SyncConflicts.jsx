import { useCallback, useEffect, useState } from 'react';
import Modal from '../../../components/ui/Modal.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { CONFLICT_CHOICES } from '../../../infrastructure/sync/syncTypes.js';
import { useSyncStore } from '../../../store/syncStore.js';
import { formatDateTime } from './backupMessages.js';

/** Songs changed both here and on another device, waiting for the user's decision. */
export default function SyncConflicts() {
  const controller = useSyncStore((state) => state.controller);
  const conflictCount = useSyncStore((state) => state.conflictCount);
  const [conflicts, setConflicts] = useState([]);
  const [reviewing, setReviewing] = useState(null);

  const reload = useCallback(async () => {
    if (!controller) return;
    try {
      setConflicts(await controller.listConflicts());
    } catch (error) {
      console.error(error);
    }
  }, [controller]);

  useEffect(() => {
    // conflictCount changes whenever a conflict appears or is resolved.
    let active = true;
    controller?.listConflicts().then(
      (list) => active && setConflicts(list),
      (error) => console.error(error),
    );
    return () => {
      active = false;
    };
  }, [controller, conflictCount]);

  if (conflictCount === 0 || conflicts.length === 0) return null;

  return (
    <div className="sync-conflicts">
      <StatusMessage variant="error" title="Canciones con cambios en dos dispositivos">
        Se editaron aquí y en otro dispositivo antes de sincronizar. Elige qué versión conservar; mientras tanto no se
        sobrescribe ninguna.
      </StatusMessage>
      <ul className="trash-list" aria-label="Canciones con conflicto">
        {conflicts.map((conflict) => (
          <li key={conflict.songId} className="trash-list__item">
            <span className="trash-list__info">
              <span className="trash-list__title">{conflict.local.title}</span>
              <span className="trash-list__meta">Detectado el {formatDateTime(conflict.detectedAt)}</span>
            </span>
            <button type="button" className="button" onClick={() => setReviewing(conflict)}>
              Resolver
            </button>
          </li>
        ))}
      </ul>
      {reviewing && (
        <ConflictDialog
          conflict={reviewing}
          onClose={() => setReviewing(null)}
          onResolve={async (choice) => {
            await controller.resolveConflict(reviewing.songId, choice);
            setReviewing(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function summarize(song, sections) {
  const lines = sections.flatMap((section) => section.lines);
  return {
    title: song.title,
    artist: song.artist,
    updatedAt: song.updated_at,
    deleted: Boolean(song.deleted_at),
    lineCount: lines.filter((line) => line.lyrics.trim() !== '').length,
    chordCount: lines.reduce((total, line) => total + line.chords.length, 0),
    excerpt: lines
      .map((line) => line.lyrics.trim())
      .filter(Boolean)
      .slice(0, 3),
  };
}

function VersionSummary({ heading, summary }) {
  return (
    <div className="conflict-version">
      <h3 className="conflict-version__heading">{heading}</h3>
      <p className="conflict-version__title">
        {summary.title}
        {summary.artist && <span> · {summary.artist}</span>}
      </p>
      <p className="conflict-version__meta">
        Modificada el {formatDateTime(summary.updatedAt)} · {summary.lineCount} líneas · {summary.chordCount} acordes
        {summary.deleted && ' · en la papelera'}
      </p>
      {summary.excerpt.length > 0 && (
        <blockquote className="conflict-version__excerpt">
          {summary.excerpt.map((line, index) => (
            <span key={index}>{line}</span>
          ))}
        </blockquote>
      )}
    </div>
  );
}

function ConflictDialog({ conflict, onClose, onResolve }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const local = summarize(conflict.local, conflict.local.sections);
  const remote = summarize(conflict.remote.song, conflict.remote.sections);

  const choose = async (choice) => {
    setPending(true);
    setFailed(false);
    try {
      await onResolve(choice);
    } catch (error) {
      console.error(error);
      setFailed(true);
      setPending(false);
    }
  };

  return (
    <Modal title={`«${local.title}» cambió en dos dispositivos`} onClose={pending ? () => {} : onClose}>
      <div className="conflict-versions">
        <VersionSummary heading="En este dispositivo" summary={local} />
        <VersionSummary heading="En la nube (otro dispositivo)" summary={remote} />
      </div>
      {failed && <StatusMessage variant="error">No se pudo aplicar tu elección. Inténtalo de nuevo.</StatusMessage>}
      <div className="conflict-actions">
        <button type="button" className="button" disabled={pending} onClick={() => choose(CONFLICT_CHOICES.KEEP_LOCAL)}>
          Quedarme con la de este dispositivo
        </button>
        <button type="button" className="button" disabled={pending} onClick={() => choose(CONFLICT_CHOICES.KEEP_REMOTE)}>
          Quedarme con la de la nube
        </button>
        <button type="button" className="button button--primary" disabled={pending} onClick={() => choose(CONFLICT_CHOICES.KEEP_BOTH)}>
          Guardar las dos
        </button>
        <button type="button" className="button button--quiet" disabled={pending} onClick={onClose}>
          Decidir más tarde
        </button>
      </div>
    </Modal>
  );
}
