/**
 * Asks the browser not to evict IndexedDB data under storage pressure.
 * Browsers may decline silently; the app keeps working either way.
 * @returns {Promise<boolean>} whether storage is persistent.
 */
export async function requestPersistentStorage(storage = globalThis.navigator?.storage) {
  if (!storage?.persist) return false;
  try {
    if (await storage.persisted()) return true;
    return await storage.persist();
  } catch (error) {
    console.warn('Persistent storage request failed', error);
    return false;
  }
}
