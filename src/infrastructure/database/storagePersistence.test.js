import { describe, expect, it, vi } from 'vitest';
import { requestPersistentStorage } from './storagePersistence.js';

describe('requestPersistentStorage', () => {
  it('returns false when the API is unavailable', async () => {
    expect(await requestPersistentStorage(undefined)).toBe(false);
  });

  it('does not ask again when storage is already persistent', async () => {
    const storage = { persisted: vi.fn(async () => true), persist: vi.fn() };
    expect(await requestPersistentStorage(storage)).toBe(true);
    expect(storage.persist).not.toHaveBeenCalled();
  });

  it('returns the browser decision', async () => {
    const storage = { persisted: async () => false, persist: async () => false };
    expect(await requestPersistentStorage(storage)).toBe(false);
  });

  it('handles errors without throwing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const storage = { persisted: async () => { throw new Error('denied'); }, persist: vi.fn() };
    expect(await requestPersistentStorage(storage)).toBe(false);
    warn.mockRestore();
  });
});
