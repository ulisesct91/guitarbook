import { useMemo } from 'react';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import { createChordTransposer, formatChord, isValidKey } from '../../music-engine/index.js';
import { DEFAULT_PREFERENCES, getPracticeKey } from '../utils/practiceSettings.js';
import { collectSongChords } from '../utils/songChords.js';
import { useSongPreferences } from './useSongPreferences.js';

/**
 * How a song is shown with the user's practice settings: chords are
 * transposed only for display; the stored chords never change.
 */
export function useSongDisplay(song) {
  const preferencesResult = useSongPreferences(song.id);
  const preferences = preferencesResult.data ?? DEFAULT_PREFERENCES;
  const originalKey = isValidKey(song.original_key) ? song.original_key : null;
  const { transpose_semitones: semitones, notation } = preferences;

  const transpose = useMemo(
    () => createChordTransposer(semitones, { originalKey, notation }),
    [semitones, originalKey, notation],
  );
  const renderChord = useMemo(() => (chord) => formatChord(transpose(chord)), [transpose]);
  const songChords = useMemo(() => collectSongChords(song.sections, transpose), [song.sections, transpose]);

  return {
    // Wait for the stored transposition so the song never flashes in the wrong key.
    ready: preferencesResult.status !== LOAD_STATUS.LOADING,
    preferencesError: preferencesResult.status === LOAD_STATUS.ERROR,
    preferences,
    updatePreferences: preferencesResult.update,
    originalKey,
    practiceKey: getPracticeKey(originalKey, semitones, notation),
    semitones,
    transpose,
    renderChord,
    songChords,
  };
}
