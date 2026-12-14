// GET /r/<code>  (rewritten to /api/r?code=<code>)
// Counts the click and redirects to the Google review page (or the offer page).
import { handler, db } from './_lib.js';

export default handler(async (req, res) => {
  const code = String(req.query.code || '');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (!/^[A-Za-z0-9]{8,16}$/.test(code)) return res.status(404).send('Link not found');
  // Link-preview bots (iMessage, WhatsApp) fetch links too; don't count them as clicks.
  const ua = String(req.headers['user-agent'] || '');
  const isBot = /bot|crawler|spider|preview|facebookexternalhit|whatsapp|slack|discord|telegram/i.test(ua);
  let target = null;
  if (isBot) {
    const { data } = await db().from('rj_links').select('target_url').eq('code', code).maybeSingle();
    target = data?.target_url || null;
  } else {
    const { data, error } = await db().rpc('rj_log_click', { p_code: code });
    if (error) throw error;
    target = data;
  }
  if (!target || !/^https:\/\//.test(target)) return res.status(404).send('Link not found');
  res.redirect(302, target);
});
