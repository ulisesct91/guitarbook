import { useCallback, useRef, useState } from 'react';
import { getSongService, VersionConflictError } from '../../songs/services/songService.js';

export const SAVE_STATUS = Object.freeze({
  SAVING: 'saving',
  SAVED: 'saved',
  ERROR: 'error',
});

/**
 * Serializes every write for one song through a single queue, so each save
 * uses the version produced by the previous one (optimistic concurrency).
 * A version conflict means another tab or device changed the song: saving
 * stops so newer data is never overwritten.
 */
export function useSongSaver(song) {
  const [savedVersion, setSavedVersion] = useState(song.version);
  const [pendingCount, setPendingCount] = useState(0);
  const [error, setError] = useState(null);
  const queueRef = useRef(Promise.resolve());
  const versionRef = useRef(song.version);
  const stoppedErrorRef = useRef(null);

  const enqueue = useCallback((write) => {
    if (stoppedErrorRef.current) return Promise.reject(stoppedErrorRef.current);

    setPendingCount((count) => count + 1);
    const run = queueRef.current.then(async () => {
      if (stoppedErrorRef.current) throw stoppedErrorRef.current;
      const saved = await write(versionRef.current);
      versionRef.current = saved.version;
      setSavedVersion(saved.version);
      setError(null);
      return saved;
    });
    queueRef.current = run.catch(() => {});

    return run
      .catch((caught) => {
        if (caught instanceof VersionConflictError) stoppedErrorRef.current = caught;
        setError(caught);
        throw caught;
      })
      .finally(() => setPendingCount((count) => count - 1));
  }, []);

  /** Resolves to true when saved; failures are reported through `error`. */
  const saveContent = useCallback(
    (sections) =>
      enqueue((expectedVersion) => getSongService().saveSongContent(song.id, sections, { expectedVersion })).then(
        () => true,
        (caught) => {
          console.error('Song content was not saved', caught);
          return false;
        },
      ),
    [enqueue, song.id],
  );

  const saveMetadata = useCallback(
    (values) => enqueue((expectedVersion) => getSongService().updateSongMetadata(song.id, values, { expectedVersion })),
    [enqueue, song.id],
  );

  let status = SAVE_STATUS.SAVED;
  if (pendingCount > 0) status = SAVE_STATUS.SAVING;
  else if (error) status = SAVE_STATUS.ERROR;

  return {
    status,
    error,
    // The live song moved past what this editor saved: someone else wrote it.
    hasExternalChange: pendingCount === 0 && song.version > savedVersion,
    saveContent,
    saveMetadata,
  };
}
