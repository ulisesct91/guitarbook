import { useMemo } from 'react';
import { useObservable } from '../../../hooks/useObservable.js';
import { getSongPreferencesService } from '../services/songPreferencesService.js';

const EMPTY = new Map();

/** Practice preferences of every song, by id (empty while loading). */
export function useAllSongPreferences() {
  const observable = useMemo(() => getSongPreferencesService().observeAllPreferences(), []);
  return useObservable(observable).data ?? EMPTY;
}
