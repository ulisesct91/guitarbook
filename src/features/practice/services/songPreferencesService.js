import { liveQuery } from 'dexie';
import { getDatabase, SYNC_STATUS } from '../../../infrastructure/database/db.js';
import { DEFAULT_PREFERENCES, normalizePreferenceChanges } from '../utils/practiceSettings.js';

function withDefaults(record) {
  const { transpose_semitones, notation, font_size, scroll_speed } = { ...DEFAULT_PREFERENCES, ...record };
  return { transpose_semitones, notation, font_size, scroll_speed };
}

/** Practice preferences per song (transposition, notation, text size, scroll speed). */
export function createSongPreferencesService({ db = getDatabase(), now = () => new Date().toISOString() } = {}) {
  async function getPreferences(songId) {
    return withDefaults(await db.song_preferences.get(songId));
  }

  function observePreferences(songId) {
    return liveQuery(() => getPreferences(songId));
  }

  /**
   * `changes` is an object or a function of the stored preferences. The
   * function form reads and writes in one transaction, so quick repeated
   * taps (+1, +1, +1) are never lost.
   */
  async function updatePreferences(songId, changes) {
    return db.transaction('rw', db.song_preferences, async () => {
      const stored = await db.song_preferences.get(songId);
      const current = withDefaults(stored);
      const normalized = normalizePreferenceChanges(typeof changes === 'function' ? changes(current) : changes);
      const next = {
        ...stored,
        ...current,
        ...normalized,
        song_id: songId,
        updated_at: now(),
        sync_status: SYNC_STATUS.PENDING,
      };
      await db.song_preferences.put(next);
      return withDefaults(next);
    });
  }

  /** Every song's preferences as a Map by song id (for lists showing the key played in). */
  function observeAllPreferences() {
    return liveQuery(async () => {
      const rows = await db.song_preferences.toArray();
      return new Map(rows.map((row) => [row.song_id, withDefaults(row)]));
    });
  }

  return { getPreferences, observePreferences, observeAllPreferences, updatePreferences };
}

let defaultService = null;

export function getSongPreferencesService() {
  defaultService ??= createSongPreferencesService();
  return defaultService;
}
