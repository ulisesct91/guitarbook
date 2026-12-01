import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, SYNC_STATUS } from '../../../infrastructure/database/db.js';
import {
  createTagService,
  DuplicateTagNameError,
  InvalidTagNameError,
  resolveSongTags,
  TAG_NAME_MAX_LENGTH,
} from './tagService.js';

let tags;
let db;

beforeEach(() => {
  db = createDatabase(`tags-${crypto.randomUUID()}`);
  let time = Date.UTC(2026, 0, 1);
  tags = createTagService({ db, now: () => new Date((time += 1000)).toISOString() });
});

describe('tagService', () => {
  it('creates tags pending sync and lists them by name', async () => {
    await tags.createTag('  Domingo ');
    await tags.createTag('fácil');
    const list = await tags.listTags();
    expect(list.map((tag) => tag.name)).toEqual(['Domingo', 'fácil']);
    expect(list[0]).toMatchObject({ version: 1, sync_status: SYNC_STATUS.PENDING, deleted_at: null });
  });

  it('reuses an existing tag regardless of case and accents', async () => {
    const first = await tags.createTag('Fácil');
    const again = await tags.createTag('FACIL');
    expect(again.id).toBe(first.id);
    expect(await tags.listTags()).toHaveLength(1);
  });

  it('rejects empty names and trims long ones', async () => {
    await expect(tags.createTag('   ')).rejects.toBeInstanceOf(InvalidTagNameError);
    const long = await tags.createTag('x'.repeat(60));
    expect(long.name).toHaveLength(TAG_NAME_MAX_LENGTH);
  });

  it('renames a tag, refusing a name another tag already has', async () => {
    const easy = await tags.createTag('Fácil');
    await tags.createTag('Domingo');
    const renamed = await tags.renameTag(easy.id, 'Sencilla');
    expect(renamed).toMatchObject({ name: 'Sencilla', version: 2 });
    await expect(tags.renameTag(easy.id, 'domingo')).rejects.toBeInstanceOf(DuplicateTagNameError);
  });

  it('deletes softly and can restore', async () => {
    const tag = await tags.createTag('Domingo');
    await tags.deleteTag(tag.id);
    expect(await tags.listTags()).toEqual([]);
    expect((await tags.listTags({ includeDeleted: true }))[0].deleted_at).not.toBeNull();
    await tags.restoreTag(tag.id);
    expect((await tags.listTags())[0]).toMatchObject({ id: tag.id, deleted_at: null, version: 3 });
  });

  it('frees a deleted name for a new tag', async () => {
    const old = await tags.createTag('Domingo');
    await tags.deleteTag(old.id);
    const fresh = await tags.createTag('Domingo');
    expect(fresh.id).not.toBe(old.id);
    await expect(tags.restoreTag(old.id)).rejects.toBeInstanceOf(DuplicateTagNameError);
  });
});

describe('resolveSongTags', () => {
  it('returns the existing tags of a song by name, skipping deleted and unknown ids', () => {
    const byId = new Map([
      ['a', { id: 'a', name: 'Rock', deleted_at: null }],
      ['b', { id: 'b', name: 'Balada', deleted_at: null }],
      ['c', { id: 'c', name: 'Vieja', deleted_at: '2026-01-01T00:00:00.000Z' }],
    ]);
    expect(resolveSongTags(['a', 'b', 'c', 'zzz'], byId).map((tag) => tag.name)).toEqual(['Balada', 'Rock']);
    expect(resolveSongTags(undefined, byId)).toEqual([]);
  });
});
