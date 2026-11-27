import { useCallback, useMemo } from 'react';
import { useObservable } from '../../../hooks/useObservable.js';
import { getSongPreferencesService } from '../services/songPreferencesService.js';

export function useSongPreferences(songId) {
  const observable = useMemo(() => getSongPreferencesService().observePreferences(songId), [songId]);
  const result = useObservable(observable);

  const update = useCallback(
    (changes) =>
      getSongPreferencesService()
        .updatePreferences(songId, changes)
        .catch((error) => console.error('Practice preferences were not saved', error)),
    [songId],
  );

  return { ...result, update };
}
