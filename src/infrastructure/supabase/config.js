/** Public project settings (the anon key is safe in the browser; RLS protects the data). */
export const supabaseConfig = Object.freeze({
  url: import.meta.env.VITE_SUPABASE_URL ?? '',
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
});

export const isSupabaseConfigured = Boolean(supabaseConfig.url && supabaseConfig.anonKey);
