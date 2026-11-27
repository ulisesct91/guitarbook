import { useCallback, useEffect, useState } from 'react';

/**
 * Native fullscreen for the practice screen. iPhone Safari cannot make pages
 * fullscreen; there `supported` is false and the practice screen, which
 * already hides the app chrome, is used as is.
 */
export function useFullscreen() {
  const [active, setActive] = useState(() => Boolean(document.fullscreenElement));
  const supported = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);

  useEffect(() => {
    const onChange = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  const toggle = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  }, []);

  return { supported, active, toggle };
}
