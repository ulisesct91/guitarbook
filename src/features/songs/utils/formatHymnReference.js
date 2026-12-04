/** "Himnos congregacionales · 145", "N.º 145", "Himnos juveniles", or null. */
export function formatHymnReference(song) {
  const number = song.hymn_number != null ? String(song.hymn_number) : null;
  if (song.hymnal && number) return `${song.hymnal} · ${number}`;
  if (number) return `N.º ${number}`;
  return song.hymnal ?? null;
}
