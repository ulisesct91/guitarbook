import { describe, expect, it } from 'vitest';
import { normalizeSupabaseUrl, readSupabaseConfig } from './config.js';

describe('normalizeSupabaseUrl', () => {
  it('keeps only the project address', () => {
    expect(normalizeSupabaseUrl('https://abc.supabase.co')).toBe('https://abc.supabase.co');
    expect(normalizeSupabaseUrl('https://abc.supabase.co/')).toBe('https://abc.supabase.co');
    expect(normalizeSupabaseUrl('https://abc.supabase.co/rest/v1/')).toBe('https://abc.supabase.co');
    expect(normalizeSupabaseUrl('  "https://abc.supabase.co/auth/v1"  ')).toBe('https://abc.supabase.co');
    expect(normalizeSupabaseUrl('http://localhost:54321/')).toBe('http://localhost:54321');
  });

  it('treats missing or invalid addresses as not configured', () => {
    expect(normalizeSupabaseUrl(undefined)).toBe('');
    expect(normalizeSupabaseUrl('   ')).toBe('');
    expect(normalizeSupabaseUrl('abc.supabase.co')).toBe('');
    expect(normalizeSupabaseUrl('ftp://abc.supabase.co')).toBe('');
  });
});

describe('readSupabaseConfig', () => {
  it('cleans pasted values', () => {
    expect(
      readSupabaseConfig({ VITE_SUPABASE_URL: 'https://abc.supabase.co/rest/v1/', VITE_SUPABASE_ANON_KEY: " 'eyJkey' \n" }),
    ).toEqual({ url: 'https://abc.supabase.co', anonKey: 'eyJkey' });
    expect(readSupabaseConfig({})).toEqual({ url: '', anonKey: '' });
  });
});
