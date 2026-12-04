import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Whether the user has recently moved the mouse or touched the screen: true
 * on activity, false after `delay` ms without it (to fade out floating controls).
 */
export function useIdleControls(delay = 2500) {
  const [visible, setVisible] = useState(true);
  const timer = useRef(0);

  const reveal = useCallback(() => {
    setVisible(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVisible(false), delay);
  }, [delay]);

  useEffect(() => {
    // Visible at first, hidden after the first pause.
    timer.current = setTimeout(() => setVisible(false), delay);
    window.addEventListener('pointermove', reveal);
    window.addEventListener('pointerdown', reveal);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('pointermove', reveal);
      window.removeEventListener('pointerdown', reveal);
    };
  }, [reveal, delay]);

  return { visible, reveal };
}
