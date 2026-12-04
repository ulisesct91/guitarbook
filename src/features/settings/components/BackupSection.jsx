import { useCallback, useRef, useState } from 'react';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { useAsyncAction } from '../../../hooks/useAsyncAction.js';
import { downloadTextFile } from '../../../utils/downloadFile.js';
import { getBackupService } from '../services/backupService.js';
import { describeRestoreSummary, formatBackupFilename, formatDateTime, getBackupErrorMessage } from './backupMessages.js';
import HymnNumberImport from './HymnNumberImport.jsx';
import RestoreBackupDialog from './RestoreBackupDialog.jsx';

const LAST_BACKUP_KEY = 'guitarbook:last-backup-at';

function readLastBackup() {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export default function BackupSection() {
  const fileInputRef = useRef(null);
  const [lastBackupAt, setLastBackupAt] = useState(readLastBackup);
  const [pendingRestore, setPendingRestore] = useState(null);
  const [result, setResult] = useState(null);

  const exportBackup = useCallback(async () => {
    const backup = await getBackupService().exportBackup();
    downloadTextFile(formatBackupFilename(), JSON.stringify(backup, null, 2));
    try {
      localStorage.setItem(LAST_BACKUP_KEY, backup.exported_at);
    } catch {
      // Private mode: the reminder is a convenience only.
    }
    setLastBackupAt(backup.exported_at);
    return backup.data.songs.length;
  }, []);
  const exporting = useAsyncAction(exportBackup);

  const readFile = useCallback(async (file) => {
    const service = getBackupService();
    const backup = service.parseBackup(await file.text());
    const preview = await service.analyzeBackup(backup);
    setPendingRestore({ backup, preview });
  }, []);
  const reading = useAsyncAction(readFile);

  const onFileChosen = async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    setResult(null);
    await reading.run(file);
  };

  return (
    <section className="settings-section" aria-labelledby="backup-title">
      <h2 id="backup-title" className="settings-section__title">
        Copia de seguridad
      </h2>
      <p className="settings-section__text">
        Tus canciones se guardan en este dispositivo. Descarga una copia de vez en cuando para no perderlas si cambias de
        móvil o borras los datos del navegador.
      </p>
      <p className="settings-section__meta">
        {lastBackupAt ? `Última copia: ${formatDateTime(lastBackupAt)}` : 'Todavía no has descargado ninguna copia.'}
      </p>

      <div className="settings-section__actions">
        <button type="button" className="button button--primary" disabled={exporting.pending} onClick={() => exporting.run()}>
          {exporting.pending ? 'Preparando…' : 'Descargar copia'}
        </button>
        <button
          type="button"
          className="button"
          disabled={reading.pending}
          onClick={() => fileInputRef.current.click()}
        >
          {reading.pending ? 'Leyendo…' : 'Restaurar desde archivo'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          tabIndex={-1}
          aria-label="Archivo de copia de seguridad"
          onChange={onFileChosen}
        />
      </div>

      {exporting.error && <StatusMessage variant="error">No se pudo crear la copia. Inténtalo de nuevo.</StatusMessage>}
      {reading.error && <StatusMessage variant="error">{getBackupErrorMessage(reading.error)}</StatusMessage>}
      {result && <StatusMessage>{result}</StatusMessage>}

      {pendingRestore && (
        <RestoreBackupDialog
          backup={pendingRestore.backup}
          preview={pendingRestore.preview}
          onCancel={() => setPendingRestore(null)}
          onRestored={(summary) => {
            setPendingRestore(null);
            setResult(describeRestoreSummary(summary));
          }}
        />
      )}

      <HymnNumberImport />
    </section>
  );
}
