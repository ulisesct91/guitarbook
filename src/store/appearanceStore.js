import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getLocalStorage } from '../utils/browserStorage.js';

export const THEMES = Object.freeze({ SYSTEM: 'system', LIGHT: 'light', DARK: 'dark' });
export const PRACTICE_THEMES = Object.freeze({ DARK: 'dark', LIGHT: 'light', APP: 'app' });

// Read by the inline script in index.html before the app loads; keep in sync.
export const APPEARANCE_STORAGE_KEY = 'guitarbook:appearance';

const DEFAULTS = { theme: THEMES.LIGHT, practiceTheme: PRACTICE_THEMES.DARK };

/** Device-level look and feel (not synced: a phone and a laptop may differ). */
export const useAppearanceStore = create(
  persist(
    (set) => ({
      ...DEFAULTS,
      setTheme: (theme) => set({ theme }),
      setPracticeTheme: (practiceTheme) => set({ practiceTheme }),
    }),
    {
      name: APPEARANCE_STORAGE_KEY,
      storage: createJSONStorage(getLocalStorage),
      partialize: ({ theme, practiceTheme }) => ({ theme, practiceTheme }),
    },
  ),
);

export function resolveTheme(theme, prefersDark) {
  if (theme === THEMES.DARK) return 'dark';
  if (theme === THEMES.LIGHT) return 'light';
  return prefersDark ? 'dark' : 'light';
}
