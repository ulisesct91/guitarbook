import Dexie from 'dexie';

export const DATABASE_NAME = 'guitarbook';

export const SYNC_STATUS = Object.freeze({
  PENDING: 'pending',
  SYNCED: 'synced',
  /** Changed both here and on another device; waiting for the user's decision. */
  CONFLICT: 'conflict',
  /** Came with the app and was never edited: nothing to upload. */
  BUNDLED: 'bundled',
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

  // v2 – cloud sync: conflicts awaiting a decision, sync cursors/owner, and
  // pending preferences. Songs gain synced_version and purged_at (not indexed,
  // so existing rows need no upgrade).
  db.version(2).stores({
    song_preferences: 'song_id, sync_status',
    sync_conflicts: 'song_id',
    sync_state: 'key',
  });

  // v3 – tags. Songs gain tag_ids (not indexed: filtering is in memory), so
  // existing rows need no upgrade; a missing tag_ids means no tags.
  db.version(3).stores({
    tags: 'id, name, updated_at, deleted_at, sync_status',
  });
}

/**
 * Tests use separate database names with the global fake-indexeddb; injecting
 * an IndexedDB implementation through Dexie options breaks liveQuery.
 */
export function createDatabase(name = DATABASE_NAME) {
  const db = new Dexie(name);
  defineSchema(db);
  return db;
}

let defaultDatabase = null;

export function getDatabase() {
  defaultDatabase ??= createDatabase();
  return defaultDatabase;
}
