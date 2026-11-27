import { ENTRY_STATUS } from '../services/playlistService.js';

export const PLAYLIST_PARAM = 'lista';

/** Song page URL that keeps the playlist context for previous/next. */
export function songInPlaylistPath(songId, playlistId) {
  return `/songs/${songId}?${PLAYLIST_PARAM}=${encodeURIComponent(playlistId)}`;
}

/** Practice screen URL; without a playlist it is just the song's practice screen. */
export function practiceInPlaylistPath(songId, playlistId) {
  const base = `/songs/${songId}/practice`;
  return playlistId ? `${base}?${PLAYLIST_PARAM}=${encodeURIComponent(playlistId)}` : base;
}

/**
 * Position of a song among the playable songs of a playlist, with the
 * previous and next ones. Null when the song is not in the list.
 */
export function getPlaylistNeighbors(entries, songId) {
  const playable = entries.filter((entry) => entry.status === ENTRY_STATUS.AVAILABLE);
  const index = playable.findIndex((entry) => entry.songId === songId);
  if (index === -1) return null;
  return {
    position: index + 1,
    total: playable.length,
    previous: playable[index - 1]?.song ?? null,
    next: playable[index + 1]?.song ?? null,
  };
}

export function formatSongCount(count) {
  return `${count} ${count === 1 ? 'canción' : 'canciones'}`;
}
