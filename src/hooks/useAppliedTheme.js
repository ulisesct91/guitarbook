import { useEffect } from 'react';
import { resolveScreenTheme, useAppearanceStore } from '../store/appearanceStore.js';

// Browser and status bar blend with the page: ivory paper, the night-studio
// green, or true black on the dark practice screen.
const THEME_COLORS = { light: '#f6f3ea', dark: '#121814' };
const PRACTICE_DARK_COLOR = '#0a0a0a';

/**
 * Applies the theme to <html>, following the system setting when asked to.
 * The only place that sets it, so the practice screen's own theme and the
 * app's never overwrite each other.
 */
export function useAppliedTheme() {
  const theme = useAppearanceStore((state) => state.theme);
  const practiceTheme = useAppearanceStore((state) => state.practiceTheme);
  const practiceOpen = useAppearanceStore((state) => state.practiceOpen);

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = resolveScreenTheme({ theme, practiceTheme, practiceOpen }, query.matches);
      document.documentElement.dataset.theme = resolved;
      const color = practiceOpen && resolved === 'dark' ? PRACTICE_DARK_COLOR : THEME_COLORS[resolved];
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [theme, practiceTheme, practiceOpen]);
}
