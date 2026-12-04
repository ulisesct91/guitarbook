import { SECTION_TYPES, SongValidationError } from '../services/songModel.js';
import { SongNotFoundError, VersionConflictError } from '../services/songService.js';

export const SECTION_LABELS = {
  [SECTION_TYPES.INTRO]: 'Intro',
  [SECTION_TYPES.VERSE]: 'Estrofa',
  [SECTION_TYPES.PRE_CHORUS]: 'Pre-coro',
  [SECTION_TYPES.CHORUS]: 'Coro',
  [SECTION_TYPES.BRIDGE]: 'Puente',
  [SECTION_TYPES.INSTRUMENTAL]: 'Instrumental',
  [SECTION_TYPES.OUTRO]: 'Final',
  [SECTION_TYPES.CUSTOM]: 'Personalizada',
};

export function getSectionLabel(section) {
  return section.name ?? SECTION_LABELS[section.type] ?? section.type;
}

const FIELD_MESSAGES = {
  title: 'El título es obligatorio.',
  original_key: 'La tonalidad no es válida.',
  hymnal: 'El nombre del himnario es demasiado largo.',
  hymn_number: 'Escribe un número entero, por ejemplo 145.',
};

export function getFieldErrors(error) {
  if (!(error instanceof SongValidationError)) return {};
  return Object.fromEntries(
    error.issues.filter((issue) => FIELD_MESSAGES[issue.path]).map((issue) => [issue.path, FIELD_MESSAGES[issue.path]]),
  );
}

export function getSongErrorMessage(error) {
  if (!error) return null;
  if (error instanceof SongValidationError) return 'Revisa los campos marcados.';
  if (error instanceof VersionConflictError) {
    return 'La canción cambió en otra pestaña o dispositivo mientras la editabas. Recarga la página para ver la versión actual; tus cambios no se han guardado.';
  }
  if (error instanceof SongNotFoundError) return 'La canción ya no existe o fue eliminada.';
  return 'No se pudo guardar. Inténtalo de nuevo.';
}
