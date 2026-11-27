const PREFIX = 'guitarbook:lyrics-draft:';

/**
 * Unsaved lyrics drafts (e.g. waiting for the user to resolve chord anchors)
 * are mirrored to localStorage so closing the tab does not lose them.
 * Storage failures (private mode, quota) are ignored: the draft still lives in memory.
 */
export function readLyricsDraft(songId, storage = globalThis.localStorage) {
  try {
    return storage?.getItem(PREFIX + songId) ?? null;
  } catch {
    return null;
  }
}

export function writeLyricsDraft(songId, text, storage = globalThis.localStorage) {
  try {
    storage?.setItem(PREFIX + songId, text);
  } catch (error) {
    console.warn('Could not store lyrics draft', error);
  }
}

export function clearLyricsDraft(songId, storage = globalThis.localStorage) {
  try {
    storage?.removeItem(PREFIX + songId);
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}
