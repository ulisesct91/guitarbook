import { EMPTY_FILTERS, filterSongs, SORT_ORDERS, sortSongs } from '../../songs/services/songFilters.js';

const byHymnNumber = (a, b) => (a.hymn_number ?? Infinity) - (b.hymn_number ?? Infinity);

/**
 * Songs for the sing-mode search: by title, lyrics, hymnal or exact hymn
 * number, optionally within one hymnal. Within a hymnal they follow the
 * hymnal order (by number); otherwise they are alphabetical.
 */
export function searchHymns(songs, { query = '', hymnal = '' } = {}, lyricsIndex = null) {
  const matching = filterSongs(songs, { ...EMPTY_FILTERS, query }, lyricsIndex).filter(
    (song) => !hymnal || song.hymnal === hymnal,
  );
  const alphabetical = sortSongs(matching, SORT_ORDERS.TITLE);
  return hymnal ? [...alphabetical].sort(byHymnNumber) : alphabetical;
}
