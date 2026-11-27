import { useEffect, useState } from 'react';

export const LOAD_STATUS = Object.freeze({
  LOADING: 'loading',
  SUCCESS: 'success',
  ERROR: 'error',
});

const LOADING_STATE = Object.freeze({ status: LOAD_STATUS.LOADING, data: undefined, error: null });

/**
 * Subscribes to an observable ({ subscribe({ next, error }) }) and exposes its
 * latest value with explicit loading and error states. Memoize the observable
 * (useMemo) so it is only recreated when its inputs change.
 */
export function useObservable(observable) {
  const [state, setState] = useState({ source: null, data: undefined, error: null });

  useEffect(() => {
    const subscription = observable.subscribe({
      next: (data) => setState({ source: observable, data, error: null }),
      error: (error) => setState({ source: observable, data: undefined, error }),
    });
    return () => subscription.unsubscribe();
  }, [observable]);

  if (state.source !== observable) return LOADING_STATE;
  if (state.error) return { status: LOAD_STATUS.ERROR, data: undefined, error: state.error };
  return { status: LOAD_STATUS.SUCCESS, data: state.data, error: null };
}
