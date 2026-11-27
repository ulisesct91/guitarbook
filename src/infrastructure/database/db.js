import Dexie from 'dexie';

export const DATABASE_NAME = 'guitarbook';

export const SYNC_STATUS = Object.freeze({
  PENDING: 'pending',
  SYNCED: 'synced',
});

/**
 * Schema history. Never edit a published version: add a new `db.version(n)`
 * with an `upgrade()` callback so existing local data is migrated, not lost.
 * Booleans (is_favorite) are not indexable in IndexedDB, so they are filtered in memory.
 */
function defineSchema(db) {
  db.version(1).stores({
    songs: 'id, user_id, title, artist, original_key, category, updated_at, deleted_at, sync_status',
    song_sections: 'id, song_id',
    song_lines: 'id, section_id, song_id',
    chord_events: 'id, line_id, song_id',
    playlists: 'id, user_id, name, updated_at, deleted_at, sync_status',
    playlist_songs: '[playlist_id+song_id], playlist_id, song_id',
    song_preferences: 'song_id',
  });
}

/**
 * @param {string} [name]
 * @param {{ indexedDB?: IDBFactory, IDBKeyRange?: typeof IDBKeyRange }} [options]
 *   Allows tests to inject an in-memory IndexedDB implementation.
 */
export function createDatabase(name = DATABASE_NAME, options = {}) {
  const db = new Dexie(name, options);
  defineSchema(db);
  return db;
}

let defaultDatabase = null;

export function getDatabase() {
  defaultDatabase ??= createDatabase();
  return defaultDatabase;
}
