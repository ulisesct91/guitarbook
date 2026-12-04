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
      // Whether the practice screen is open (not stored): it may have its own theme.
      practiceOpen: false,
      setPracticeOpen: (practiceOpen) => set({ practiceOpen }),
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

/** The theme on screen: the practice screen's own one while it is open, otherwise the app's. */
export function resolveScreenTheme({ theme, practiceTheme, practiceOpen }, prefersDark) {
  if (practiceOpen && practiceTheme !== PRACTICE_THEMES.APP) return practiceTheme;
  return resolveTheme(theme, prefersDark);
}
