import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, SYNC_STATUS } from '../../../infrastructure/database/db.js';
import { DEFAULT_PREFERENCES, PreferencesValidationError } from '../utils/practiceSettings.js';
import { createSongPreferencesService } from './songPreferencesService.js';

let db;
let service;

beforeEach(() => {
  db = createDatabase(`prefs-${crypto.randomUUID()}`);
  service = createSongPreferencesService({ db, now: () => '2026-01-01T00:00:00.000Z' });
});

afterEach(() => db.delete());

describe('song preferences', () => {
  it('returns defaults for songs without stored preferences', async () => {
    expect(await service.getPreferences('song-1')).toEqual(DEFAULT_PREFERENCES);
  });

  it('stores changes per song and marks them pending', async () => {
    await service.updatePreferences('song-1', { transpose_semitones: 2, notation: 'flats' });
    expect(await service.getPreferences('song-1')).toEqual({ ...DEFAULT_PREFERENCES, transpose_semitones: 2, notation: 'flats' });
    expect(await service.getPreferences('song-2')).toEqual(DEFAULT_PREFERENCES);
    expect(await db.song_preferences.get('song-1')).toMatchObject({ song_id: 'song-1', sync_status: SYNC_STATUS.PENDING });
  });

  it('applies functional updates against the stored value', async () => {
    const increment = (current) => ({ transpose_semitones: current.transpose_semitones + 1 });
    await Promise.all([1, 2, 3].map(() => service.updatePreferences('song-1', increment)));
    expect((await service.getPreferences('song-1')).transpose_semitones).toBe(3);
  });

  it('keeps transposition within one octave', async () => {
    await service.updatePreferences('song-1', { transpose_semitones: 7 });
    expect((await service.getPreferences('song-1')).transpose_semitones).toBe(-5);
    await service.updatePreferences('song-1', { transpose_semitones: -12 });
    expect((await service.getPreferences('song-1')).transpose_semitones).toBe(0);
  });

  it.each([
    [{ transpose_semitones: 1.5 }],
    [{ notation: 'solfege' }],
    [{ font_size: 500 }],
    [{ scroll_speed: 0 }],
    [{ unknown: true }],
  ])('rejects invalid changes %j without writing', async (changes) => {
    await expect(service.updatePreferences('song-1', changes)).rejects.toBeInstanceOf(PreferencesValidationError);
    expect(await db.song_preferences.count()).toBe(0);
  });

  it('emits updates to observers', async () => {
    const values = [];
    const subscription = service.observePreferences('song-1').subscribe({ next: (value) => values.push(value) });
    await expect.poll(() => values.length).toBeGreaterThan(0);
    await service.updatePreferences('song-1', { font_size: 140 });
    await expect.poll(() => values.at(-1)?.font_size).toBe(140);
    subscription.unsubscribe();
  });
});
