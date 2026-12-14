import { supabase } from './supabase';

// Calls a ReviewJet Vercel function with the signed-in user's access token.
export async function callApi<T = unknown>(path: string, body: Record<string, unknown>): Promise<T> {
    const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
    const token = data.session?.access_token;
    if (!token) throw new Error('Please sign in again.');
    const res = await fetch(`/api/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
    return json as T;
}
