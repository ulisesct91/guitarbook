import { BACKUP_ERRORS, BackupFormatError } from '../services/backupService.js';

const dateFormatter = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

export function formatDateTime(isoString) {
  return isoString ? dateFormatter.format(new Date(isoString)) : '';
}

export function getBackupErrorMessage(error) {
  if (!(error instanceof BackupFormatError)) return 'No se pudo completar la operación. Tus datos no han cambiado.';
  switch (error.code) {
    case BACKUP_ERRORS.NOT_JSON:
    case BACKUP_ERRORS.NOT_A_BACKUP:
      return 'Ese archivo no es una copia de seguridad de ICIAR himnario.';
    case BACKUP_ERRORS.NEWER_VERSION:
      return 'La copia se hizo con una versión más nueva de ICIAR himnario. Actualiza la app e inténtalo de nuevo.';
    case BACKUP_ERRORS.INVALID_SONG:
      return `La copia está dañada: hay una canción con datos no válidos (${error.detail}). No se ha restaurado nada.`;
    case BACKUP_ERRORS.INVALID_PLAYLIST:
      return 'La copia está dañada: hay una lista con datos no válidos. No se ha restaurado nada.';
    case BACKUP_ERRORS.INVALID_TAG:
      return 'La copia está dañada: hay una etiqueta con datos no válidos. No se ha restaurado nada.';
    default:
      return 'No se pudo leer la copia de seguridad.';
  }
}

export function formatBackupFilename(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `guitarbook-copia-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

export function describeRestoreSummary(summary) {
  const parts = [];
  if (summary.added) parts.push(`${summary.added} ${summary.added === 1 ? 'canción nueva' : 'canciones nuevas'}`);
  if (summary.replaced) parts.push(`${summary.replaced} reemplazada${summary.replaced === 1 ? '' : 's'} por la copia`);
  if (summary.copied) parts.push(`${summary.copied} guardada${summary.copied === 1 ? '' : 's'} como copia`);
  if (summary.keptLocal) parts.push(`${summary.keptLocal} sin cambios (se conservó la de este dispositivo)`);
  if (summary.unchanged) parts.push(`${summary.unchanged} ya estaba${summary.unchanged === 1 ? '' : 'n'} al día`);
  if (summary.playlistsAdded) parts.push(`${summary.playlistsAdded} lista${summary.playlistsAdded === 1 ? '' : 's'}`);
  return parts.length ? `Restauración completada: ${parts.join(', ')}.` : 'La copia no contenía canciones.';
}
