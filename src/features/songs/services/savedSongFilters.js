import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getLocalStorage } from '../../../utils/browserStorage.js';

/**
 * The library's last filters (as the URL search string), kept on this device
 * so leaving "Mis canciones" and coming back does not lose them. They change
 * only when the user changes or clears a filter.
 */
export const useSavedSongFilters = create(
  persist(() => ({ search: '' }), {
    name: 'guitarbook:song-filters',
    storage: createJSONStorage(getLocalStorage),
  }),
);

export function getSavedSongFilters() {
  return useSavedSongFilters.getState().search;
}

export function saveSongFilters(params) {
  useSavedSongFilters.setState({ search: params.toString() });
}
