/**
 * localStorage when it is usable; otherwise (private mode quirks, tests in
 * Node) an in-memory stand-in so preferences still work for the session.
 */
export function getLocalStorage() {
  try {
    const storage = globalThis.localStorage;
    if (storage && typeof storage.setItem === 'function') return storage;
  } catch {
    // Access can throw when storage is disabled.
  }
  return createMemoryStorage();
}

let memoryStorage = null;

function createMemoryStorage() {
  if (memoryStorage) return memoryStorage;
  const values = new Map();
  memoryStorage = {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  return memoryStorage;
}
