export const EMPTY_FILTERS = Object.freeze({ query: '', category: '', key: '', favoritesOnly: false });

const PARAM_NAMES = { query: 'q', category: 'category', key: 'key', favoritesOnly: 'favorites' };

/** Lowercases and strips diacritics so "corazon" matches "Corazón". */
export function normalizeSearchText(text) {
  return (text ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

export function filterSongs(songs, filters = EMPTY_FILTERS) {
  const query = normalizeSearchText(filters.query);
  return songs.filter((song) => {
    if (filters.favoritesOnly && !song.is_favorite) return false;
    if (filters.category && song.category !== filters.category) return false;
    if (filters.key && song.original_key !== filters.key) return false;
    if (!query) return true;
    return normalizeSearchText(song.title).includes(query) || normalizeSearchText(song.artist).includes(query);
  });
}

export function hasActiveFilters(filters) {
  return Boolean(filters.query.trim() || filters.category || filters.key || filters.favoritesOnly);
}

function uniqueSorted(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

export function getCategoryOptions(songs) {
  return uniqueSorted(songs.map((song) => song.category));
}

export function getKeyOptions(songs) {
  return uniqueSorted(songs.map((song) => song.original_key));
}

export function getRecentSongs(songs, limit = 5) {
  return [...songs].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, limit);
}

export function readFiltersFromParams(params) {
  return {
    query: params.get(PARAM_NAMES.query) ?? '',
    category: params.get(PARAM_NAMES.category) ?? '',
    key: params.get(PARAM_NAMES.key) ?? '',
    favoritesOnly: params.get(PARAM_NAMES.favoritesOnly) === '1',
  };
}

export function writeFiltersToParams(filters) {
  const params = new URLSearchParams();
  if (filters.query) params.set(PARAM_NAMES.query, filters.query);
  if (filters.category) params.set(PARAM_NAMES.category, filters.category);
  if (filters.key) params.set(PARAM_NAMES.key, filters.key);
  if (filters.favoritesOnly) params.set(PARAM_NAMES.favoritesOnly, '1');
  return params;
}
