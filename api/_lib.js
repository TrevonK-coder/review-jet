// Shared server helpers for the ReviewJet Vercel functions.
// Runs on the server only. Secrets come from Vercel environment variables, never from the browser.
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

// Stop words: Twilio's defaults plus the FCC's standard list (stop, quit, end, revoke, opt out, cancel,
// unsubscribe; effective Nov 25, 2026) and French ARRET. Compared after keyword(), so "Opt out",
// "opt-out", "OPT OUT!" and "OPTOUT" all match.
export const STOP_WORDS = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'OPTOUT', 'REVOKE', 'ARRET'];
// START and UNSTOP only lift an opt-out. They never create consent to marketing texts, and a plain
// "yes" is an ordinary reply, not a re-subscribe (on US toll-free, Twilio only lets START/UNSTOP undo a block).
export const START_WORDS = ['START', 'UNSTOP'];

// "  Opt-Out! " -> "OPTOUT"; "Arrêt" -> "ARRET". Case, spaces, hyphens, accents and end punctuation are ignored.
export function keyword(body) {
  return String(body || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[\s\-_.!,]+/g, '');
}
// Also stop on a longer reply that clearly asks to stop ("stop texting me", "please unsubscribe me"),
// erring towards honouring it. CANCEL, END and QUIT count only on their own, so "can I cancel my
// appointment" stays an ordinary reply.
const CLEAR_STOP = /\b(STOP|STOPALL|UNSUBSCRIBE|REVOKE|OPT ?OUT|ARRET)\b/;
export function isStopWord(body) {
  if (STOP_WORDS.includes(keyword(body))) return true;
  const words = String(body || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[-_]/g, ' ');
  return CLEAR_STOP.test(words);
}
export const isStartWord = (body) => START_WORDS.includes(keyword(body));

export function env(name) {
  const v = process.env[name];
  if (!v) throw new HttpError(500, `Server is missing ${name}. Add it in Vercel project settings.`);
  return v;
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

let admin;
export function db() {
  if (!admin) {
    admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return admin;
}

export function publicUrl() {
  return env('RJ_PUBLIC_URL').replace(/\/+$/, '');
}

// Wrap a handler: JSON errors, no stack traces to the client.
export function handler(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status >= 500) console.error('[reviewjet]', err);
      if (!res.headersSent) res.status(status).json({ error: err instanceof HttpError ? err.message : 'Server error' });
    }
  };
}

// The signed-in Supabase user, from the Authorization: Bearer <access token> header.
export async function requireUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new HttpError(401, 'Please sign in again.');
  const { data, error } = await db().auth.getUser(token);
  if (error || !data?.user) throw new HttpError(401, 'Please sign in again.');
  return data.user;
}

export async function requireMember(userId, businessId, { owner = false } = {}) {
  if (!isUuid(businessId)) throw new HttpError(400, 'Missing business.');
  const { data, error } = await db()
    .from('rj_members')
    .select('role')
    .eq('business_id', businessId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(403, 'You are not a member of this business.');
  if (owner && data.role !== 'owner') throw new HttpError(403, 'Only the business owner can do this.');
  return data.role;
}

export function isUuid(v) {
  return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

// ---------- encryption of the Twilio auth token (AES-256-GCM) ----------
function key() {
  const k = Buffer.from(env('RJ_ENCRYPTION_KEY'), 'base64');
  if (k.length !== 32) throw new HttpError(500, 'RJ_ENCRYPTION_KEY must be 32 bytes, base64 encoded.');
  return k;
}

export function seal(plain) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), ct.toString('base64')].join(':');
}

export function unseal(sealed) {
  const [v, iv, tag, ct] = String(sealed).split(':');
  if (v !== 'v1') throw new Error('Unknown token format');
  const d = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(ct, 'base64')), d.final()]).toString('utf8');
}

// ---------- Twilio ----------
function basic(accountSid, authToken) {
  return 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64');
}

export async function twilioGetService(accountSid, authToken, serviceSid) {
  const r = await fetch(`https://messaging.twilio.com/v1/Services/${serviceSid}`, {
    headers: { Authorization: basic(accountSid, authToken) },
  });
  if (r.status === 401) throw new HttpError(400, 'Twilio rejected the Account SID or Auth Token.');
  if (r.status === 404) throw new HttpError(400, 'That Messaging Service was not found in this Twilio account.');
  if (!r.ok) throw new HttpError(502, `Twilio answered ${r.status}. Try again in a minute.`);
  return r.json();
}

export async function twilioSend({ accountSid, authToken, serviceSid, to, body, statusCallback }) {
  const form = new URLSearchParams({ To: to, MessagingServiceSid: serviceSid, Body: body, StatusCallback: statusCallback });
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: basic(accountSid, authToken), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}

// https://www.twilio.com/docs/usage/security#validating-requests
export function twilioSignatureOk(authToken, url, params, signature) {
  if (!signature) return false;
  const payload = Object.keys(params)
    .sort()
    .reduce((acc, k) => acc + k + (Array.isArray(params[k]) ? params[k].join('') : params[k] ?? ''), url);
  const expected = crypto.createHmac('sha1', authToken).update(Buffer.from(payload, 'utf8')).digest('base64');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Find the business a Twilio webhook belongs to and check the signature with its auth token.
export async function verifyTwilioWebhook(req, path) {
  const params = typeof req.body === 'object' && req.body ? req.body : Object.fromEntries(new URLSearchParams(String(req.body || '')));
  const accountSid = params.AccountSid;
  const serviceSid = params.MessagingServiceSid;
  let q = db().from('rj_twilio').select('business_id, account_sid, auth_token_enc');
  if (serviceSid) q = q.eq('messaging_service_sid', serviceSid);
  else if (accountSid) q = q.eq('account_sid', accountSid);
  else throw new HttpError(400, 'Unknown sender');
  const { data: rows, error } = await q.limit(5);
  if (error) throw error;
  for (const row of rows || []) {
    if (accountSid && row.account_sid !== accountSid) continue;
    const token = unseal(row.auth_token_enc);
    if (twilioSignatureOk(token, publicUrl() + path, params, req.headers['x-twilio-signature'])) {
      return { businessId: row.business_id, params };
    }
  }
  throw new HttpError(403, 'Bad signature');
}

// ---------- phone numbers ----------
// Canada and US only for now (+1, NANP).
export function toE164(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  const ten = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(ten)) return null;
  return '+1' + ten;
}

export function shortCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(10);
  let out = '';
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}

// Hour (0-23) right now in a time zone.
export function localHour(timeZone, now = new Date()) {
  const h = new Intl.DateTimeFormat('en-CA', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(now);
  return Number(h);
}
