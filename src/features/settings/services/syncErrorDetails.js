// PostgREST: function not found / PostgreSQL: undefined column, undefined function.
const MISSING_SCHEMA_CODES = new Set(['SCHEMA_OUTDATED', 'PGRST202', 'PGRST204', '42703', '42883']);

const LABELS = {
  song: ['canción', 'canciones'],
  tag: ['etiqueta', 'etiquetas'],
  playlist: ['lista', 'listas'],
};

function itemKind(item) {
  if (item.tagId) return 'tag';
  if (item.playlistId) return 'playlist';
  return 'song';
}

/**
 * What the user (or whoever helps them) needs to know about a failed sync:
 * how many records failed, the server's own message and, when it is clearly a
 * database that misses a migration, that hint.
 */
export function describeSyncError(sync) {
  const error = sync?.error;
  if (!error) return null;

  // A round that failed as a whole keeps the previous round's result: ignore it.
  const lastErrors = sync.lastResult?.errors ?? [];
  const failed = lastErrors[0]?.error === error ? lastErrors : [];
  const counts = failed.reduce((acc, item) => {
    const kind = itemKind(item);
    acc[kind] = (acc[kind] ?? 0) + 1;
    return acc;
  }, {});
  const summary = Object.entries(counts)
    .map(([kind, count]) => `${count} ${LABELS[kind][count === 1 ? 0 : 1]}`)
    .join(', ');

  const message = [error.code, error.message].filter(Boolean).join(' · ') || String(error);
  const missingSchema =
    MISSING_SCHEMA_CODES.has(error.code) || /could not find the function|does not exist/i.test(error.message ?? '');

  return {
    summary: summary ? `Con problemas: ${summary}.` : null,
    message,
    hint: missingSchema ? 'Parece que falta aplicar una migración en Supabase (ver docs/supabase.md).' : null,
  };
}
