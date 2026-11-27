import { useCallback, useState } from 'react';

/**
 * Wraps an async function with pending and error state. `run` resolves to the
 * action result, or to undefined when it failed (the error is kept in state).
 */
export function useAsyncAction(action) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  const run = useCallback(
    async (...args) => {
      setPending(true);
      setError(null);
      try {
        return await action(...args);
      } catch (caught) {
        console.error(caught);
        setError(caught);
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [action],
  );

  return { run, pending, error, clearError: () => setError(null) };
}
