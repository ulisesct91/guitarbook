export const SORT_ORDERS = Object.freeze({
  TITLE: 'title',
  ARTIST: 'artist',
  RECENTLY_ADDED: 'added',
  RECENTLY_UPDATED: 'updated',
});

/** Wait after the last keystroke before searching (lyrics search scans every song). */
export const SEARCH_DEBOUNCE_MS = 250;

export const EMPTY_FILTERS = Object.freeze({
  query: '',
  tag: '',
  category: '',
  key: '',
  favoritesOnly: false,
  sort: SORT_ORDERS.TITLE,
});

/** Special tag filter values; tag ids are UUIDs, so they never collide. */
export const TAG_FILTERS = Object.freeze({ ANY: 'any', NONE: 'none' });

const PARAM_NAMES = { query: 'q', tag: 'tag', category: 'category', key: 'key', favoritesOnly: 'favorites', sort: 'sort' };

// ignorePunctuation: "¡Me gusta cantar!" sorts under M, not before A.
const textCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true, ignorePunctuation: true });

const COMPARATORS = {
  [SORT_ORDERS.TITLE]: (a, b) => textCollator.compare(a.title, b.title),
  // Songs without an artist go last.
  [SORT_ORDERS.ARTIST]: (a, b) =>
    (!a.artist - !b.artist) || textCollator.compare(a.artist ?? '', b.artist ?? '') || textCollator.compare(a.title, b.title),
  [SORT_ORDERS.RECENTLY_ADDED]: (a, b) => b.created_at.localeCompare(a.created_at),
  [SORT_ORDERS.RECENTLY_UPDATED]: (a, b) => b.updated_at.localeCompare(a.updated_at),
};

/** Returns a sorted copy; unknown orders fall back to title. */
export function sortSongs(songs, sort = SORT_ORDERS.TITLE) {
  return [...songs].sort(COMPARATORS[sort] ?? COMPARATORS[SORT_ORDERS.TITLE]);
}

/**
 * Lowercases, strips accents and turns punctuation into spaces, so
 * "senor, ven" matches "¡Señor ven!" and "corazon" matches "Corazón".
 */
export function normalizeSearchText(text) {
  return (text ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Pre-normalized lyrics for searching: the whole song as one text (a phrase
 * can span two lines) plus each line, to show where it matched.
 */
export function buildLyricsIndex(lyricsBySong) {
  const index = new Map();
  for (const [songId, lines] of lyricsBySong) {
    const normalizedLines = lines.map((lyrics) => ({ text: normalizeSearchText(lyrics), lyrics }));
    index.set(songId, { text: normalizedLines.map((line) => line.text).join(' '), lines: normalizedLines });
  }
  return index;
}

function matchesMetadata(song, query) {
  return (
    normalizeSearchText(song.title).includes(query) ||
    normalizeSearchText(song.artist).includes(query) ||
    normalizeSearchText(song.hymnal).includes(query) ||
    // A number finds that hymn number exactly (145 is not 1450).
    (song.hymn_number != null && String(song.hymn_number) === query)
  );
}

function matchesTag(song, tag, activeTagIds) {
  // Songs may still point at deleted tags; those do not count.
  const tagIds = (song.tag_ids ?? []).filter((id) => !activeTagIds || activeTagIds.has(id));
  if (tag === TAG_FILTERS.ANY) return tagIds.length > 0;
  if (tag === TAG_FILTERS.NONE) return tagIds.length === 0;
  return tagIds.includes(tag);
}

/** `activeTagIds` (optional Set) leaves deleted tags out of the tag filter. */
export function filterSongs(songs, filters = EMPTY_FILTERS, lyricsIndex = null, activeTagIds = null) {
  const query = normalizeSearchText(filters.query);
  return songs.filter((song) => {
    if (filters.favoritesOnly && !song.is_favorite) return false;
    if (filters.tag && !matchesTag(song, filters.tag, activeTagIds)) return false;
    if (filters.category && song.category !== filters.category) return false;
    if (filters.key && song.original_key !== filters.key) return false;
    if (!query) return true;
    return matchesMetadata(song, query) || Boolean(lyricsIndex?.get(song.id)?.text.includes(query));
  });
}

/**
 * The lyrics line to show for a search that matched only the lyrics; null
 * when the title or artist already explains the result.
 */
export function findLyricsMatch(song, rawQuery, lyricsIndex) {
  const query = normalizeSearchText(rawQuery);
  if (!query || matchesMetadata(song, query)) return null;
  const entry = lyricsIndex?.get(song.id);
  if (!entry?.text.includes(query)) return null;
  // A phrase across two lines is in no single line: show the line where it starts.
  const firstWord = query.split(' ')[0];
  const line =
    entry.lines.find((candidate) => candidate.text.includes(query)) ??
    entry.lines.find((candidate) => candidate.text.includes(firstWord));
  return line?.lyrics ?? null;
}

export function hasActiveFilters(filters) {
  return Boolean(filters.query.trim() || filters.tag || filters.category || filters.key || filters.favoritesOnly);
}

function uniqueSorted(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

export function getCategoryOptions(songs) {
  return uniqueSorted(songs.map((song) => song.category));
}

export function getHymnalOptions(songs) {
  return uniqueSorted(songs.map((song) => song.hymnal));
}

export function getKeyOptions(songs) {
  return uniqueSorted(songs.map((song) => song.original_key));
}

/** Index letter for a title: first letter without accents, "#" for digits and symbols. */
export function getTitleInitial(title) {
  const first = normalizeSearchText(title).charAt(0).toUpperCase();
  return /\p{L}/u.test(first) ? first : '#';
}

/**
 * Previous and next song in songbook order (by title), for leafing through
 * the library from a song page. Null at either end.
 */
export function getLibraryNeighbors(songs, songId) {
  const ordered = sortSongs(songs, SORT_ORDERS.TITLE);
  const index = ordered.findIndex((song) => song.id === songId);
  if (index === -1) return { previous: null, next: null };
  return { previous: ordered[index - 1] ?? null, next: ordered[index + 1] ?? null };
}

export function getRecentSongs(songs, limit = 5) {
  return [...songs].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, limit);
}

export function readFiltersFromParams(params) {
  return {
    query: params.get(PARAM_NAMES.query) ?? '',
    tag: params.get(PARAM_NAMES.tag) ?? '',
    category: params.get(PARAM_NAMES.category) ?? '',
    key: params.get(PARAM_NAMES.key) ?? '',
    favoritesOnly: params.get(PARAM_NAMES.favoritesOnly) === '1',
    sort: Object.values(SORT_ORDERS).includes(params.get(PARAM_NAMES.sort)) ? params.get(PARAM_NAMES.sort) : SORT_ORDERS.TITLE,
  };
}

export function writeFiltersToParams(filters) {
  const params = new URLSearchParams();
  if (filters.query) params.set(PARAM_NAMES.query, filters.query);
  if (filters.tag) params.set(PARAM_NAMES.tag, filters.tag);
  if (filters.category) params.set(PARAM_NAMES.category, filters.category);
  if (filters.key) params.set(PARAM_NAMES.key, filters.key);
  if (filters.favoritesOnly) params.set(PARAM_NAMES.favoritesOnly, '1');
  if (filters.sort && filters.sort !== SORT_ORDERS.TITLE) params.set(PARAM_NAMES.sort, filters.sort);
  return params;
}
