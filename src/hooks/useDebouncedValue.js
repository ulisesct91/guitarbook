import { useEffect, useState } from 'react';

/**
 * The value, but only after it has stopped changing for `delayMs`. Clearing
 * it (empty string) applies at once so the full list comes back immediately.
 */
export function useDebouncedValue(value, delayMs) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), value === '' ? 0 : delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return value === '' ? value : debounced;
}
