import { SYNC_STATUS } from '../database/db.js';

const TAG_CURSOR_KEY = 'tags_cursor';
const PAGE_SIZE = 100;
const PULL_OVERLAP_MS = 60_000;

const TAG_FIELDS = ['id', 'name', 'version', 'created_at', 'updated_at', 'deleted_at'];

function toRemoteTag(tag) {
  return Object.fromEntries(TAG_FIELDS.map((field) => [field, tag[field] ?? null]));
}

/**
 * Tag half of the sync round. A tag is only a name (and whether it is
 * deleted), so when it changed on two devices the most recent change wins:
 * the older one never overwrites a newer version.
 */
export function createTagSync({ db, tagStore, remote, getState, setState, now }) {
  function storeRemote(remoteTag) {
    return tagStore.writeTag(remoteTag, { syncStatus: SYNC_STATUS.SYNCED, syncedVersion: remoteTag.version });
  }

  /** Keeps the local change, as a new version on top of the remote one. */
  function rebaseOnRemote(local, remoteTag) {
    return tagStore.writeTag(
      { ...local, version: Math.max(local.version, remoteTag.version) + 1, updated_at: now() },
      { syncStatus: SYNC_STATUS.PENDING, syncedVersion: remoteTag.version },
    );
  }

  /** Both sides changed: returns true when the local change must still be uploaded. */
  async function resolve(local, remoteTag) {
    const sameChange = local.name === remoteTag.name && (local.deleted_at ?? null) === (remoteTag.deleted_at ?? null);
    if (sameChange || remoteTag.updated_at > local.updated_at) {
      await storeRemote(remoteTag);
      return false;
    }
    await rebaseOnRemote(local, remoteTag);
    return true;
  }

  async function applyRemote(remoteTag) {
    const local = await db.tags.get(remoteTag.id);
    if (!local) return storeRemote(remoteTag);
    if (remoteTag.version <= (local.synced_version ?? 0)) return undefined;
    if (local.sync_status === SYNC_STATUS.SYNCED) return storeRemote(remoteTag);
    return resolve(local, remoteTag);
  }

  async function markPushed(tagId, pushedVersion) {
    await db.transaction('rw', db.tags, async () => {
      const current = await db.tags.get(tagId);
      if (!current) return;
      // Edits made while uploading stay pending for the next round.
      await db.tags.put({
        ...current,
        synced_version: pushedVersion,
        sync_status: current.version === pushedVersion ? SYNC_STATUS.SYNCED : current.sync_status,
      });
    });
  }

  async function pushOne(tagId) {
    // A refused upload is resolved and retried once; a second refusal waits for the next round.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const local = await db.tags.get(tagId);
      if (!local || local.sync_status !== SYNC_STATUS.PENDING) return false;
      const result = await remote.pushTag(toRemoteTag(local), local.synced_version ?? null);
      if (result.status === 'ok') {
        await markPushed(tagId, local.version);
        return true;
      }
      if (!(await resolve(local, result.remote))) return false;
    }
    return false;
  }

  async function push(summary, errors) {
    const pending = await db.tags.where('sync_status').equals(SYNC_STATUS.PENDING).toArray();
    for (const tag of pending) {
      try {
        if (await pushOne(tag.id)) summary.tagsPushed += 1;
      } catch (error) {
        if (error?.network) throw error;
        errors.push({ tagId: tag.id, error });
      }
    }
  }

  async function pull(summary) {
    const saved = await getState(TAG_CURSOR_KEY);
    let cursor = saved ? { at: new Date(Date.parse(saved.at) - PULL_OVERLAP_MS).toISOString(), id: null } : { at: null, id: null };
    let newest = saved;
    for (;;) {
      const page = await remote.pullTags(cursor, PAGE_SIZE);
      for (const remoteTag of page) {
        const before = await db.tags.get(remoteTag.id);
        await applyRemote(remoteTag);
        const after = await db.tags.get(remoteTag.id);
        if (!before || before.synced_version !== after?.synced_version) summary.tagsPulled += 1;
      }
      if (page.length === 0) break;
      const last = page.at(-1);
      cursor = { at: last.server_updated_at, id: last.id };
      if (!newest || last.server_updated_at > newest.at) newest = { at: last.server_updated_at };
      await setState(TAG_CURSOR_KEY, newest);
      if (page.length < PAGE_SIZE) break;
    }
  }

  return { push, pull };
}
