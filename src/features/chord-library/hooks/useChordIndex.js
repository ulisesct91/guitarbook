import { useCallback, useEffect, useState } from 'react';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import { loadGuitarChordIndex } from '../data/guitarChords.js';

/** Loads the validated voicing index on first use; `retry` reloads after an error. */
export function useChordIndex() {
  const [state, setState] = useState({ status: LOAD_STATUS.LOADING, data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadGuitarChordIndex().then(
      (index) => !cancelled && setState({ status: LOAD_STATUS.SUCCESS, data: index, error: null }),
      (error) => !cancelled && setState({ status: LOAD_STATUS.ERROR, data: null, error }),
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: LOAD_STATUS.LOADING, data: null, error: null });
    setAttempt((value) => value + 1);
  }, []);

  return { ...state, retry };
}
