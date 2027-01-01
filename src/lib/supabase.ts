import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function isRealSupabaseUrl(raw: string | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  if (/your-project-ref|example\.com|placeholder/i.test(trimmed)) return false;
  return true;
}

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const url = isRealSupabaseUrl(rawUrl) ? rawUrl!.trim() : undefined;

export const isSupabaseConfigured = Boolean(url && anonKey && !/your-anon-key|placeholder/i.test(anonKey));

/**
 * Browser-safe Supabase client (uses anon/publishable key only — never service_role).
 * Gracefully returns `null` when env vars are unset or placeholders so offline seed mode stays intact.
 */
export const supabase: SupabaseClient | null =
  isSupabaseConfigured && url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;
