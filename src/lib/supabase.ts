import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// A password-reset email link lands with #...type=recovery. Read it before the client clears the hash.
export const arrivedFromRecovery = typeof window !== 'undefined' && window.location.hash.includes('type=recovery');

export const isConfigured = Boolean(url && anonKey);

// Only the public anon key lives in the browser. RLS decides what each user can see.
export const supabase: SupabaseClient | null = isConfigured
    ? createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true } })
    : null;
