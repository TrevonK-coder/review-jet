// Public customer opt-in form: https://<app>/join/<business id>
// GET  /api/join?b=<business id>                  -> { name, contact_line }  (public business info only)
// POST /api/join { b, name, phone, agree, website } -> records express consent for this business
// This is the "proof of opt-in" link Twilio toll-free / 10DLC verification asks for.
import { handler, db, toE164, isUuid, HttpError } from './_lib.js';

const HOURLY_CAP = 60; // web sign-ups per business per hour, to blunt abuse

async function publicBusiness(id) {
  if (!isUuid(id)) throw new HttpError(404, 'This sign-up link is not valid.');
  const { data, error } = await db().from('rj_businesses').select('id, name, contact_line').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, 'This sign-up link is not valid.');
  return data;
}

export default handler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    const b = await publicBusiness(String(req.query.b || ''));
    return res.status(200).json({ name: b.name, contact_line: b.contact_line });
  }
  if (req.method !== 'POST') throw new HttpError(405, 'Use GET or POST');

  const { b, name, phone, agree, website } = req.body || {};
  // Honeypot: real people never fill the hidden "website" field.
  if (website) return res.status(200).json({ ok: true });
  const business = await publicBusiness(String(b || ''));
  const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
  if (cleanName.length < 1 || cleanName.length > 120) throw new HttpError(400, 'Please enter your name.');
  const e164 = toE164(phone);
  if (!e164) throw new HttpError(400, 'Please enter a Canadian or US mobile number.');
  if (agree !== true) throw new HttpError(400, 'Please tick the box to agree to texts.');

  const since = new Date(Date.now() - 3600000).toISOString();
  const { count, error: cErr } = await db().from('rj_customers').select('id', { count: 'exact', head: true })
    .eq('business_id', business.id).like('consent_note', 'Web sign-up form%').gte('consent_at', since);
  if (cErr) throw cErr;
  if ((count || 0) >= HOURLY_CAP) throw new HttpError(429, 'Too many sign-ups right now. Please try again later.');

  const now = new Date().toISOString();
  const note = `Web sign-up form ${now.slice(0, 10)}`;
  const { data: existing, error: eErr } = await db().from('rj_customers').select('id')
    .eq('business_id', business.id).eq('phone', e164).maybeSingle();
  if (eErr) throw eErr;

  if (existing) {
    // Upgrade to express consent. Does not count as a visit and does not lift an opt-out.
    const { error } = await db().from('rj_customers')
      .update({ consent: 'express', consent_note: note, consent_at: now, consent_by: null })
      .eq('id', existing.id);
    if (error) throw error;
  } else {
    const { error } = await db().from('rj_customers').insert({
      business_id: business.id, name: cleanName, phone: e164, consent: 'express', consent_note: note, consent_at: now, consent_by: null,
    });
    if (error) throw error;
  }
  res.status(200).json({ ok: true });
});
