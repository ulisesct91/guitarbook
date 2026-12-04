import { describe, expect, it } from 'vitest';
import { buildLyricsIndex } from '../../songs/services/songFilters.js';
import { searchHymns } from './hymnSearch.js';

const SONGS = [
  { id: 'a', title: 'Sublime gracia', hymnal: 'Himnos congregacionales', hymn_number: 20 },
  { id: 'b', title: 'Cuán grande es Él', hymnal: 'Himnos congregacionales', hymn_number: 145 },
  { id: 'c', title: 'Amigo soy de Dios', hymnal: 'Himnos infantiles', hymn_number: 145 },
  { id: 'd', title: 'Blackbird' },
];
const ids = (songs) => songs.map((song) => song.id);

describe('searchHymns', () => {
  it('lists every song alphabetically', () => {
    expect(ids(searchHymns(SONGS))).toEqual(['c', 'd', 'b', 'a']);
  });

  it('follows the hymnal order within a hymnal', () => {
    expect(ids(searchHymns(SONGS, { hymnal: 'Himnos congregacionales' }))).toEqual(['a', 'b']);
  });

  it('finds a hymn number, optionally within a hymnal', () => {
    expect(ids(searchHymns(SONGS, { query: '145' }))).toEqual(['c', 'b']);
    expect(ids(searchHymns(SONGS, { query: '145', hymnal: 'Himnos infantiles' }))).toEqual(['c']);
  });

  it('finds songs by their lyrics', () => {
    const index = buildLyricsIndex(new Map([['b', ['Señor mi Dios, al contemplar los cielos']]]));
    expect(ids(searchHymns(SONGS, { query: 'contemplar' }, index))).toEqual(['b']);
  });
});
