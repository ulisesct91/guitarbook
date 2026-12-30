import { useMemo } from 'react';
import { LOAD_STATUS, useObservable } from '../../../hooks/useObservable.js';
import { useBundledSongsStore } from '../../../store/bundledSongsStore.js';
import { buildLyricsIndex } from '../services/songFilters.js';
import { getSongService } from '../services/songService.js';

export function useSongList() {
  const observable = useMemo(() => getSongService().observeSongList(), []);
  const installing = useBundledSongsStore((state) => state.installing);
  const result = useObservable(observable);
  // On the first start the list is empty only until the bundled songs arrive.
  if (installing && result.data?.length === 0) return { status: LOAD_STATUS.LOADING, data: undefined, error: null };
  return result;
}

export function useSong(id) {
  const observable = useMemo(() => getSongService().observeSong(id), [id]);
  return useObservable(observable);
}

/** Songs in the trash, most recently deleted first. */
export function useDeletedSongs() {
  const observable = useMemo(() => getSongService().observeSongList({ includeDeleted: true }), []);
  const result = useObservable(observable);
  const data = useMemo(
    () => result.data?.filter((song) => song.deleted_at).sort((a, b) => b.deleted_at.localeCompare(a.deleted_at)),
    [result.data],
  );
  return { ...result, data };
}

/** Normalized lyrics of every song for the search; null until loaded. */
export function useLyricsSearchIndex() {
  const observable = useMemo(() => getSongService().observeSongLyrics(), []);
  const { data } = useObservable(observable);
  return useMemo(() => (data ? buildLyricsIndex(data) : null), [data]);
}
