import { useEffect } from 'react';
import { resolveTheme, useAppearanceStore } from '../store/appearanceStore.js';

// Browser and status bar blend with the page: ivory paper, or the night-studio green.
const THEME_COLORS = { light: '#f6f3ea', dark: '#121814' };

/** Applies the chosen theme to <html> and follows the system setting when asked to. */
export function useAppliedTheme() {
  const theme = useAppearanceStore((state) => state.theme);

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = resolveTheme(theme, query.matches);
      document.documentElement.dataset.theme = resolved;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[resolved]);
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [theme]);
}
