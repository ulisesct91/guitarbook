import { create } from 'zustand';

/** Whether the songs that come with the app are still being installed at start. */
export const useBundledSongsStore = create(() => ({ installing: true }));
