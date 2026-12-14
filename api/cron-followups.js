// GET /api/cron-followups  (Vercel Cron, once a day; see vercel.json)
// Sends the one follow-up per visit for review requests that went out 3 to 10 days ago and got no
// tap, no reply and no opt-out. Every text still passes all the checks in _send.js (quiet hours,
// consent, opt-outs, daily cap), so a business in its night hours is simply skipped until tomorrow.
//
// Off unless both are set in Vercel: CRON_SECRET (Vercel sends it as a Bearer token) and
// RJ_AUTO_FOLLOWUPS=on. Until then staff send follow-ups by hand, as today.
import crypto from 'node:crypto';
import { handler, db, HttpError } from './_lib.js';
import { sendText, FOLLOWUP_AFTER_DAYS } from './_send.js';

const DAY = 86400000;
const WINDOW_DAYS = 10;   // don't chase a review request older than this
const MAX_PER_RUN = 200;

export default handler(async (req, res) => {
  const secret = process.env.CRON_SECRET || '';
  const given = String(req.headers.authorization || '');
  const expected = `Bearer ${secret}`;
  const ok = secret && given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) throw new HttpError(401, 'Not allowed');
  if (process.env.RJ_AUTO_FOLLOWUPS !== 'on') return res.status(200).json({ ok: true, skipped: 'RJ_AUTO_FOLLOWUPS is not on' });

  const now = Date.now();
  const { data: rows, error } = await db()
    .from('rj_messages')
    .select('id, customer_id, status, rj_links(click_count), rj_customers!inner(*)')
    .eq('kind', 'review')
    .not('status', 'in', '(failed,undelivered,sending)')
    .lte('created_at', new Date(now - FOLLOWUP_AFTER_DAYS * DAY).toISOString())
    .gte('created_at', new Date(now - WINDOW_DAYS * DAY).toISOString())
    .eq('rj_customers.status', 'sent')
    .is('rj_customers.opted_out_at', null)
    .order('created_at', { ascending: true })
    .limit(MAX_PER_RUN);
  if (error) throw error;

  const tally = { sent: 0, skipped: 0, failed: 0 };
  const seen = new Set();
  for (const row of rows || []) {
    const customer = row.rj_customers;
    if (!customer || seen.has(customer.id)) continue;
    seen.add(customer.id);
    if ((row.rj_links || []).some((l) => l.click_count > 0)) { tally.skipped++; continue; }
    try {
      await sendText({ customer, kind: 'followup', sentBy: null });
      tally.sent++;
    } catch (err) {
      if (err instanceof HttpError && err.status < 500) tally.skipped++;
      else { tally.failed++; console.error('[reviewjet] follow-up failed', customer.id, err?.message); }
    }
  }
  res.status(200).json({ ok: true, ...tally });
});
