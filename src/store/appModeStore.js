import { create } from 'zustand';

// The app opened at its start page (home-screen icon, or the bare address):
// it asks first whether to play guitar or sing. Opening a link to a song, or
// coming back to the start page later, goes straight in.
const openedAtStart = typeof window !== 'undefined' && window.location.pathname === '/';

/** In memory only: the question is asked again each time the app opens. */
export const useAppModeStore = create((set) => ({
  choicePending: openedAtStart,
  markModeChosen: () => set({ choicePending: false }),
}));
