import { useMemo } from 'react';
import { useObservable } from '../../../hooks/useObservable.js';
import { getSongService } from '../services/songService.js';

export function useSongList() {
  const observable = useMemo(() => getSongService().observeSongList(), []);
  return useObservable(observable);
}

export function useSong(id) {
  const observable = useMemo(() => getSongService().observeSong(id), [id]);
  return useObservable(observable);
}
