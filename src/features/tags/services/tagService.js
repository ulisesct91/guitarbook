import { liveQuery } from 'dexie';
import { getDatabase, SYNC_STATUS } from '../../../infrastructure/database/db.js';
import { createId as defaultCreateId } from '../../../utils/createId.js';

export const TAG_NAME_MAX_LENGTH = 40;

export class InvalidTagNameError extends Error {
  constructor() {
    super('A tag needs a name');
    this.name = 'InvalidTagNameError';
  }
}

export class DuplicateTagNameError extends Error {
  constructor(name) {
    super(`A tag named "${name}" already exists`);
    this.name = 'DuplicateTagNameError';
    this.tagName = name;
  }
}

export class TagNotFoundError extends Error {
  constructor(id) {
    super(`Tag not found: ${id}`);
    this.name = 'TagNotFoundError';
    this.tagId = id;
  }
}

// "fácil", "Facil" and "FÁCIL" are the same tag.
const nameCollator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

export function normalizeTagName(name) {
  const trimmed = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (!trimmed) throw new InvalidTagNameError();
  return trimmed.slice(0, TAG_NAME_MAX_LENGTH);
}

export function sortTags(tags) {
  return [...tags].sort((a, b) => nameCollator.compare(a.name, b.name));
}

/** The song's tags that still exist, by name; deleted or unknown ids are skipped. */
export function resolveSongTags(tagIds, tagsById) {
  return sortTags((tagIds ?? []).map((id) => tagsById.get(id)).filter((tag) => tag && !tag.deleted_at));
}

/**
 * Local-first tags. Every change bumps `version` and marks the tag pending
 * for sync. Songs refer to tags by id (song.tag_ids); deleting a tag is a
 * soft delete that songs simply stop showing, so no song is rewritten.
 */
export function createTagService({
  db = getDatabase(),
  now = () => new Date().toISOString(),
  createId = defaultCreateId,
} = {}) {
  async function listTags({ includeDeleted = false } = {}) {
    const tags = await db.tags.toArray();
    return sortTags(includeDeleted ? tags : tags.filter((tag) => !tag.deleted_at));
  }

  async function findActiveByName(name, exceptId = null) {
    const tags = await db.tags.toArray();
    return tags.find((tag) => !tag.deleted_at && tag.id !== exceptId && nameCollator.compare(tag.name, name) === 0) ?? null;
  }

  async function loadForWrite(id) {
    const tag = await db.tags.get(id);
    if (!tag) throw new TagNotFoundError(id);
    return tag;
  }

  function nextRevision(tag, changes) {
    return { ...tag, ...changes, version: tag.version + 1, updated_at: now(), sync_status: SYNC_STATUS.PENDING };
  }

  /** Creates a tag, or returns the existing one with the same name. */
  async function createTag(name) {
    const normalized = normalizeTagName(name);
    return db.transaction('rw', db.tags, async () => {
      const existing = await findActiveByName(normalized);
      if (existing) return existing;
      const timestamp = now();
      const tag = {
        id: createId(),
        user_id: null,
        name: normalized,
        version: 1,
        created_at: timestamp,
        updated_at: timestamp,
        deleted_at: null,
        synced_version: null,
        sync_status: SYNC_STATUS.PENDING,
      };
      await db.tags.add(tag);
      return tag;
    });
  }

  async function renameTag(id, name) {
    const normalized = normalizeTagName(name);
    return db.transaction('rw', db.tags, async () => {
      const tag = await loadForWrite(id);
      if (await findActiveByName(normalized, id)) throw new DuplicateTagNameError(normalized);
      if (tag.name === normalized) return tag;
      const renamed = nextRevision(tag, { name: normalized });
      await db.tags.put(renamed);
      return renamed;
    });
  }

  /** Soft delete: songs keep the id but no longer show the tag. Can be undone. */
  async function deleteTag(id) {
    await db.transaction('rw', db.tags, async () => {
      const tag = await loadForWrite(id);
      if (!tag.deleted_at) await db.tags.put(nextRevision(tag, { deleted_at: now() }));
    });
  }

  async function restoreTag(id) {
    await db.transaction('rw', db.tags, async () => {
      const tag = await loadForWrite(id);
      if (!tag.deleted_at) return;
      // Restoring next to a newer tag with the same name would show two identical tags.
      if (await findActiveByName(tag.name, id)) throw new DuplicateTagNameError(tag.name);
      await db.tags.put(nextRevision(tag, { deleted_at: null }));
    });
  }

  /** Stores a tag as given (from the cloud or a backup), keeping its identity and version. */
  async function writeTag(record, { syncStatus = SYNC_STATUS.PENDING, syncedVersion } = {}) {
    const tag = {
      id: record.id,
      user_id: record.user_id ?? null,
      name: normalizeTagName(record.name),
      version: record.version ?? 1,
      created_at: record.created_at,
      updated_at: record.updated_at,
      deleted_at: record.deleted_at ?? null,
      synced_version: syncedVersion === undefined ? (record.synced_version ?? null) : syncedVersion,
      sync_status: syncStatus,
    };
    await db.tags.put(tag);
    return tag;
  }

  function observeTags(options) {
    return liveQuery(() => listTags(options));
  }

  return { listTags, observeTags, createTag, renameTag, deleteTag, restoreTag, writeTag };
}

let defaultTagService = null;

export function getTagService() {
  defaultTagService ??= createTagService();
  return defaultTagService;
}
