import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getLocalStorage } from '../../../utils/browserStorage.js';

const MAX_RECENT = 12;

/**
 * Songs opened on this device, most recent first, for "continue practising".
 * Device-local on purpose: syncing every song opening would create constant
 * traffic and conflicts for something that only matters where you play.
 */
export const useRecentSongsStore = create(
  persist(
    () => ({ recent: [] }),
    { name: 'guitarbook:recent-songs', storage: createJSONStorage(getLocalStorage) },
  ),
);

export function recordSongOpened(songId, now = new Date().toISOString()) {
  useRecentSongsStore.setState((state) => ({
    recent: [{ songId, openedAt: now }, ...state.recent.filter((entry) => entry.songId !== songId)].slice(0, MAX_RECENT),
  }));
}

/** Recent entries joined with the songs that still exist (deleted ones are skipped). */
export function joinRecentSongs(recent, songs) {
  const byId = new Map(songs.map((song) => [song.id, song]));
  return recent.map((entry) => byId.get(entry.songId)).filter(Boolean);
}
