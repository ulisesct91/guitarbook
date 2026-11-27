import { useMemo } from 'react';
import { useObservable } from '../../../hooks/useObservable.js';
import { getPlaylistService } from '../services/playlistService.js';

export function usePlaylistList(options) {
  const includeDeleted = options?.includeDeleted ?? false;
  const observable = useMemo(() => getPlaylistService().observePlaylistList({ includeDeleted }), [includeDeleted]);
  return useObservable(observable);
}

/** Playlist with its entries; pass null to skip loading. */
export function usePlaylist(id) {
  const observable = useMemo(
    () => (id ? getPlaylistService().observePlaylist(id) : { subscribe: ({ next }) => (next(null), { unsubscribe() {} }) }),
    [id],
  );
  return useObservable(observable);
}

export function usePlaylistIdsForSong(songId) {
  const observable = useMemo(() => getPlaylistService().observePlaylistIdsForSong(songId), [songId]);
  return useObservable(observable);
}
