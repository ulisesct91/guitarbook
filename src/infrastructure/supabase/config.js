/** Removes spaces and surrounding quotes that often come along when pasting. */
function cleanSetting(value) {
  return String(value ?? '')
    .trim()
    .replace(/^(['"])(.*)\1$/, '$2')
    .trim();
}

/**
 * The client needs the bare project address. A URL copied from the dashboard
 * often ends in "/rest/v1/" or "/", which makes every auth call fail with
 * "Invalid path specified in request URL"; keep only scheme and host.
 */
export function normalizeSupabaseUrl(value) {
  const text = cleanSetting(value);
  if (!text) return '';
  try {
    const url = new URL(text);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : '';
  } catch {
    return '';
  }
}

export function readSupabaseConfig(env) {
  return Object.freeze({
    url: normalizeSupabaseUrl(env.VITE_SUPABASE_URL),
    anonKey: cleanSetting(env.VITE_SUPABASE_ANON_KEY),
  });
}

/** Public project settings (the anon key is safe in the browser; RLS protects the data). */
export const supabaseConfig = readSupabaseConfig(import.meta.env);

export const isSupabaseConfigured = Boolean(supabaseConfig.url && supabaseConfig.anonKey);
