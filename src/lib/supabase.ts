import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { gtbAuth } from './gtbAuth.js';

// Public values (the anon/publishable key is meant for browsers; RLS protects the data).
// Vercel env vars win; these defaults keep the app working if they are missing.
const DEFAULT_URL = 'https://tniprxbgdcixrjoilprx.supabase.co';
const DEFAULT_PUBLISHABLE_KEY = 'sb_publishable_KOM89JSU2hulpautIh4Wjg_yLyDTan_';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || DEFAULT_URL;
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || DEFAULT_PUBLISHABLE_KEY;

// A password-reset email link lands with #...type=recovery. Read it before the client clears the hash.
export const arrivedFromRecovery = typeof window !== 'undefined' && window.location.hash.includes('type=recovery');

export const isConfigured = Boolean(url && anonKey);

// Only the public anon key lives in the browser. RLS decides what each user can see.
export const supabase: SupabaseClient | null = isConfigured
    ? // One sign-in for every *.gladtobuild.tech site (see gtbAuth.js).
      createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true, ...gtbAuth() } })
    : null;
