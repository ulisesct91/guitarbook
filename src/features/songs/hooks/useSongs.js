import { useMemo } from 'react';
import { useObservable } from '../../../hooks/useObservable.js';
import { buildLyricsIndex } from '../services/songFilters.js';
import { getSongService } from '../services/songService.js';

export function useSongList() {
  const observable = useMemo(() => getSongService().observeSongList(), []);
  return useObservable(observable);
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
