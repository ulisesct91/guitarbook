import { SYNC_STATUS } from '../database/db.js';

const REPAIR_KEY = 'song_fields_repaired_v1';
const BATCH_SIZE = 100;

const hasTags = (song) => (song.tag_ids ?? []).length > 0;
const hasValue = (value) => value !== null && value !== undefined;

function hasRepairableFields(song) {
  return hasTags(song) || hasValue(song.hymnal) || hasValue(song.hymn_number);
}

/** Fields the local copy has and the cloud copy lacks; null when nothing is missing. */
function missingFields(local, remote) {
  const missing = {};
  if (hasTags(local) && !hasTags(remote)) missing.tag_ids = local.tag_ids;
  if (hasValue(local.hymnal) && !hasValue(remote.hymnal)) missing.hymnal = local.hymnal;
  if (hasValue(local.hymn_number) && !hasValue(remote.hymn_number)) missing.hymn_number = local.hymn_number;
  return Object.keys(missing).length > 0 ? missing : null;
}

/**
 * One-time repair. Before the tags and hymn-number migrations were applied
 * on the server, it accepted songs but silently dropped `tag_ids`, `hymnal`
 * and `hymn_number`, and the device marked them as synced. For each synced
 * song that has those fields locally but not in the cloud, the missing
 * fields are added on top of the current cloud copy as a new pending
 * version, so newer changes made on other devices are kept too.
 */
export function createSongFieldRepair({ db, songStore, remote, getState, setState }) {
  async function repairBatch(locals) {
    const items = await remote.getSongs(locals.map((song) => song.id));
    const remoteById = new Map(items.map((item) => [item.song.id, item]));
    let repaired = 0;
    for (const local of locals) {
      const item = remoteById.get(local.id);
      if (!item || item.song.purged_at) continue;
      const missing = missingFields(local, item.song);
      if (!missing) continue;
      // Re-read: the song may have been edited while the cloud was queried.
      const current = await db.songs.get(local.id);
      if (current?.sync_status !== SYNC_STATUS.SYNCED) continue;
      await songStore.writeSongAggregate(
        { ...item.song, ...missing, version: item.song.version + 1 },
        item.sections,
        { syncStatus: SYNC_STATUS.PENDING, syncedVersion: item.song.version },
      );
      repaired += 1;
    }
    return repaired;
  }

  /** Returns how many songs were queued for upload again. */
  async function run() {
    if (await getState(REPAIR_KEY)) return 0;
    const candidates = await db.songs
      .filter(
        (song) =>
          song.sync_status === SYNC_STATUS.SYNCED &&
          hasValue(song.synced_version) &&
          !song.purged_at &&
          hasRepairableFields(song),
      )
      .toArray();
    let repaired = 0;
    for (let start = 0; start < candidates.length; start += BATCH_SIZE) {
      repaired += await repairBatch(candidates.slice(start, start + BATCH_SIZE));
    }
    await setState(REPAIR_KEY, true);
    return repaired;
  }

  return { run };
}
