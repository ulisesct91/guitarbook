/** A failure to reach the server (offline, DNS, timeout): retry later. */
export class SyncNetworkError extends Error {
  constructor(cause) {
    super('The sync server could not be reached', { cause });
    this.name = 'SyncNetworkError';
    this.network = true;
  }
}

/** The server answered with an error (permissions, invalid data...). */
export class SyncServerError extends Error {
  constructor(message, { code = null, cause } = {}) {
    super(message, { cause });
    this.name = 'SyncServerError';
    this.code = code;
  }
}

/**
 * Cloud operations used by the sync engine, on top of a generic RPC call
 * `rpc(name, params)` that resolves to the function's JSON result. The same
 * API runs against Supabase in the app and against PostgreSQL in tests.
 */
export function createRemoteSongApi({ rpc }) {
  return {
    getSchemaVersion: () => rpc('sync_schema_version', {}),
    pushSong: (song, sections, baseVersion) =>
      rpc('push_song', { p_song: song, p_sections: sections, p_base_version: baseVersion }),
    purgeSong: (id, baseVersion) => rpc('purge_song', { p_id: id, p_base_version: baseVersion }),
    pullSongs: (cursor, limit) => rpc('pull_songs', { p_since: cursor.at, p_since_id: cursor.id, p_limit: limit }),
    getSongs: (ids) => rpc('get_songs', { p_ids: ids }),
    pushPreferences: (preferences) => rpc('push_preferences', { p_preferences: preferences }),
    pullPreferences: (since) => rpc('pull_preferences', { p_since: since }),
    pushPlaylist: (playlist, songIds, baseVersion) =>
      rpc('push_playlist', { p_playlist: playlist, p_song_ids: songIds, p_base_version: baseVersion }),
    pullPlaylists: (cursor, limit) => rpc('pull_playlists', { p_since: cursor.at, p_since_id: cursor.id, p_limit: limit }),
    pushTag: (tag, baseVersion) => rpc('push_tag', { p_tag: tag, p_base_version: baseVersion }),
    pullTags: (cursor, limit) => rpc('pull_tags', { p_since: cursor.at, p_since_id: cursor.id, p_limit: limit }),
  };
}
