import { describe, expect, it } from 'vitest';
import { createId } from './createId.js';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('createId', () => {
  it('uses crypto.randomUUID when available', () => {
    expect(createId()).toMatch(UUID_V4);
  });

  it('falls back to getRandomValues in insecure contexts', () => {
    const insecureCrypto = { getRandomValues: (array) => globalThis.crypto.getRandomValues(array) };
    const ids = Array.from({ length: 200 }, () => createId(insecureCrypto));
    ids.forEach((id) => expect(id).toMatch(UUID_V4));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
