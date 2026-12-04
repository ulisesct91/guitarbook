// Shared by scripts/himnos-to-backup.js (which created the songs from a hymn
// list) and the app (which later fills in their hymnal and number). Both must
// derive the same song ids from the same list, so the logic lives here once.

export const cleanHymnTitle = (hymn) =>
  String(hymn.title ?? '')
    .replace(/\s+/g, ' ')
    .trim();

/** "HIMNOS CONGREGACIONALES.pptx" -> "Himnos congregacionales"; null without a file. */
export function hymnalNameFromFile(fileName) {
  const base = String(fileName ?? '')
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return null;
  const lower = base.toLocaleLowerCase('es');
  return lower.charAt(0).toLocaleUpperCase('es') + lower.slice(1);
}

/** Stable UUID (version 5 layout) from the hex SHA-1 of a text key. */
export function stableIdFromSha1Hex(hex) {
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/**
 * The text key of each hymn in a list ([{ archivo, title, number, lyrics }]),
 * in list order. A repeated key gets "#2", "#3"...; an empty repeat of a hymn
 * already in the list is skipped (returned in `skipped`).
 */
export function assignHymnKeys(hymns) {
  const entries = [];
  const skipped = [];
  const usedKeys = new Set();
  hymns.forEach((hymn, index) => {
    const title = cleanHymnTitle(hymn);
    if (!title) throw new Error(`Himno en la posición ${index} sin título`);
    let key = `himno:${hymn.archivo ?? ''}:${hymn.number ?? index}:${title}`;
    if (usedKeys.has(key)) {
      if (!String(hymn.lyrics ?? '').trim()) {
        skipped.push({ hymn, index });
        return;
      }
      let copy = 2;
      while (usedKeys.has(`${key}#${copy}`)) copy += 1;
      key = `${key}#${copy}`;
    }
    usedKeys.add(key);
    entries.push({ hymn, key });
  });
  return { entries, skipped };
}

/** Hymnal and number to store for a hymn of the list (each may be null). */
export function hymnNumbering(hymn) {
  const number = Number.isInteger(hymn.number) && hymn.number > 0 ? hymn.number : null;
  return { hymnal: hymnalNameFromFile(hymn.archivo), hymn_number: number };
}
