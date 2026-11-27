import { buildChordIndex } from '../services/chordLibrary.js';

let indexPromise = null;

/**
 * Loads chords-db guitar voicings (MIT licence) on first use. The data lives
 * in its own chunk so it does not slow down opening the app, and the service
 * worker can cache it for offline use.
 */
export function loadGuitarChordIndex() {
  indexPromise ??= import('@tombatossals/chords-db/lib/guitar.json')
    .then((module) => buildChordIndex(module.default))
    .catch((error) => {
      indexPromise = null;
      throw error;
    });
  return indexPromise;
}
