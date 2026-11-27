import { describe, expect, it } from 'vitest';
import {
  EMPTY_FILTERS,
  filterSongs,
  getCategoryOptions,
  getKeyOptions,
  getRecentSongs,
  hasActiveFilters,
  normalizeSearchText,
  readFiltersFromParams,
  writeFiltersToParams,
  buildLyricsIndex,
  findLyricsMatch,
  SORT_ORDERS,
  sortSongs,
} from './songFilters.js';

const songs = [
  { id: '1', title: 'Corazón Espinado', artist: 'Santana', category: 'Rock', original_key: 'Am', is_favorite: true, updated_at: '2026-01-03T00:00:00.000Z' },
  { id: '2', title: 'Wonderwall', artist: 'Oasis', category: 'Rock', original_key: 'F#m', is_favorite: false, updated_at: '2026-01-05T00:00:00.000Z' },
  { id: '3', title: 'Hallelujah', artist: 'Leonard Cohen', category: 'Balada', original_key: 'C', is_favorite: true, updated_at: '2026-01-01T00:00:00.000Z' },
  { id: '4', title: 'Sin artista', artist: null, category: null, original_key: null, is_favorite: false, updated_at: '2026-01-04T00:00:00.000Z' },
];

const ids = (list) => list.map((song) => song.id);
const withFilters = (changes) => ({ ...EMPTY_FILTERS, ...changes });

describe('filterSongs', () => {
  it('returns everything without filters', () => {
    expect(ids(filterSongs(songs))).toEqual(['1', '2', '3', '4']);
  });

  it('searches title and artist ignoring case and accents', () => {
    expect(ids(filterSongs(songs, withFilters({ query: 'corazon' })))).toEqual(['1']);
    expect(ids(filterSongs(songs, withFilters({ query: 'OASIS' })))).toEqual(['2']);
    expect(ids(filterSongs(songs, withFilters({ query: '  cohen ' })))).toEqual(['3']);
    expect(filterSongs(songs, withFilters({ query: 'zzz' }))).toEqual([]);
  });

  it('filters by category, key and favorites, combined', () => {
    expect(ids(filterSongs(songs, withFilters({ category: 'Rock' })))).toEqual(['1', '2']);
    expect(ids(filterSongs(songs, withFilters({ key: 'F#m' })))).toEqual(['2']);
    expect(ids(filterSongs(songs, withFilters({ favoritesOnly: true })))).toEqual(['1', '3']);
    expect(ids(filterSongs(songs, withFilters({ category: 'Rock', favoritesOnly: true })))).toEqual(['1']);
  });
});

describe('filter helpers', () => {
  it('normalizes search text', () => {
    expect(normalizeSearchText('  ÁRBOL Niño ')).toBe('arbol nino');
    expect(normalizeSearchText('¡Señor, ven!  Oh... Jesús;')).toBe('senor ven oh jesus');
    expect(normalizeSearchText(null)).toBe('');
  });

  it('detects active filters', () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasActiveFilters(withFilters({ query: '   ' }))).toBe(false);
    expect(hasActiveFilters(withFilters({ key: 'C' }))).toBe(true);
  });

  it('builds unique, sorted options without empty values', () => {
    expect(getCategoryOptions(songs)).toEqual(['Balada', 'Rock']);
    expect(getKeyOptions(songs)).toEqual(['Am', 'C', 'F#m']);
  });

  it('returns the most recently updated songs', () => {
    expect(ids(getRecentSongs(songs, 2))).toEqual(['2', '4']);
    expect(songs[0].id).toBe('1');
  });

  it('round-trips filters through URL params', () => {
    const filters = { query: 'oasis', category: 'Rock', key: 'F#m', favoritesOnly: true, sort: 'artist' };
    const params = writeFiltersToParams(filters);
    expect(params.toString()).toBe('q=oasis&category=Rock&key=F%23m&favorites=1&sort=artist');
    expect(readFiltersFromParams(params)).toEqual(filters);
    expect(readFiltersFromParams(new URLSearchParams())).toEqual(EMPTY_FILTERS);
    expect(writeFiltersToParams(EMPTY_FILTERS).toString()).toBe('');
  });
});

describe('sortSongs', () => {
  const songs = [
    { title: 'beta', artist: 'Zoe', created_at: '2026-01-02', updated_at: '2026-01-05' },
    { title: 'Alfa', artist: null, created_at: '2026-01-03', updated_at: '2026-01-01' },
    { title: 'Gamma', artist: 'Ana', created_at: '2026-01-01', updated_at: '2026-01-03' },
  ];
  const titles = (list) => list.map((song) => song.title);

  it('sorts by title ignoring case, by default', () => {
    expect(titles(sortSongs(songs))).toEqual(['Alfa', 'beta', 'Gamma']);
  });

  it('sorts by artist with songs without artist last', () => {
    expect(titles(sortSongs(songs, SORT_ORDERS.ARTIST))).toEqual(['Gamma', 'beta', 'Alfa']);
  });

  it('sorts by most recently added or updated', () => {
    expect(titles(sortSongs(songs, SORT_ORDERS.RECENTLY_ADDED))).toEqual(['Alfa', 'beta', 'Gamma']);
    expect(titles(sortSongs(songs, SORT_ORDERS.RECENTLY_UPDATED))).toEqual(['beta', 'Gamma', 'Alfa']);
  });

  it('does not modify the original list', () => {
    sortSongs(songs, SORT_ORDERS.ARTIST);
    expect(titles(songs)).toEqual(['beta', 'Alfa', 'Gamma']);
  });
});

describe('lyrics search', () => {
  const lyricsIndex = buildLyricsIndex(
    new Map([
      ['1', ['Abre Tú mi corazón,', 'Saciado yo seré;']],
      ['3', ['¡Aleluya! Aleluya.', 'Gloria a Dios']],
    ]),
  );
  const search = (query) => ids(filterSongs(songs, withFilters({ query }), lyricsIndex));

  it('finds songs by their lyrics ignoring case, accents and punctuation', () => {
    expect(search('ABRE TU MI CORAZON')).toEqual(['1']);
    expect(search('aleluya aleluya')).toEqual(['3']);
    expect(search('saciado, yo sere')).toEqual(['1']);
    expect(search('dios')).toEqual(['3']);
  });

  it('matches a phrase that spans two lines', () => {
    expect(search('corazon saciado')).toEqual(['1']);
  });

  it('still searches only title and artist before the lyrics are loaded', () => {
    expect(ids(filterSongs(songs, withFilters({ query: 'saciado' })))).toEqual([]);
  });

  it('returns the matching lyrics line only when the title or artist did not match', () => {
    const [first, , third] = songs;
    expect(findLyricsMatch(first, 'saciado yo', lyricsIndex)).toBe('Saciado yo seré;');
    expect(findLyricsMatch(first, 'corazon saciado', lyricsIndex)).toBe('Abre Tú mi corazón,');
    expect(findLyricsMatch(first, 'corazon', lyricsIndex)).toBeNull();
    expect(findLyricsMatch(third, 'zzz', lyricsIndex)).toBeNull();
    expect(findLyricsMatch(third, '', lyricsIndex)).toBeNull();
  });
});
