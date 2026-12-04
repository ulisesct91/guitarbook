import { describe, expect, it } from 'vitest';
import { describeSyncError } from './syncErrorDetails.js';

describe('describeSyncError', () => {
  it('returns nothing without an error', () => {
    expect(describeSyncError({ error: null })).toBeNull();
  });

  it('counts the failed records and shows the server message', () => {
    const error = Object.assign(new Error('new row violates check constraint'), { code: '23514' });
    const details = describeSyncError({
      error,
      lastResult: { errors: [{ songId: 'a', error }, { songId: 'b', error }, { tagId: 't', error }] },
    });
    expect(details.summary).toBe('No se subieron: 2 canciones, 1 etiqueta.');
    expect(details.message).toBe('23514 · new row violates check constraint');
    expect(details.hint).toBeNull();
  });

  it('points to a missing migration when the server lacks a function or column', () => {
    const error = Object.assign(new Error('Could not find the function public.push_tag'), { code: 'PGRST202' });
    const details = describeSyncError({ error, lastResult: null });
    expect(details.summary).toBeNull();
    expect(details.hint).toMatch(/migración/);
  });
});
