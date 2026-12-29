const STORAGE_KEY = 'guitarbook:sing-place';

/**
 * The line being sung, kept for this tab so an accidental reload comes back to
 * it. `entry` is the visit to the page (React Router's location.key): the same
 * after a reload, but new when the hymn is opened again from the search.
 */
export function saveSingPlace({ entry, songId, lineId }) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ entry, songId, lineId }));
  } catch {
    // Storage disabled or full: singing works the same, only a reload starts over.
  }
}

/** The id of the line to come back to, or null to start from the beginning. */
export function loadSingPlace({ entry, songId }) {
  try {
    const place = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    return place?.entry === entry && place.songId === songId ? place.lineId : null;
  } catch {
    return null;
  }
}
