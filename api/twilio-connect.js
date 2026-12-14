// POST /api/twilio-connect  { businessId, accountSid, authToken, messagingServiceSid }
// POST /api/twilio-connect  { businessId, disconnect: true }
// Verifies the credentials with Twilio, then stores them server-side (token encrypted).
// The auth token is never sent back to any browser.
import { handler, requireUser, requireMember, db, seal, twilioGetService, HttpError } from './_lib.js';

export default handler(async (req, res) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Use POST');
  const user = await requireUser(req);
  const { businessId, accountSid, authToken, messagingServiceSid, disconnect } = req.body || {};
  await requireMember(user.id, businessId, { owner: true });

  if (disconnect) {
    const { error } = await db().from('rj_twilio').delete().eq('business_id', businessId);
    if (error) throw error;
    return res.status(200).json({ connected: false });
  }

  const sid = String(accountSid || '').trim();
  const token = String(authToken || '').trim();
  const mg = String(messagingServiceSid || '').trim();
  if (!/^AC[0-9a-f]{32}$/.test(sid)) throw new HttpError(400, 'Account SID should start with AC and be 34 characters.');
  if (!/^[0-9a-f]{32}$/.test(token)) throw new HttpError(400, 'Auth Token should be 32 characters.');
  if (!/^MG[0-9a-f]{32}$/.test(mg)) throw new HttpError(400, 'Messaging Service SID should start with MG and be 34 characters.');

  const service = await twilioGetService(sid, token, mg);

  const { error } = await db()
    .from('rj_twilio')
    .upsert({ business_id: businessId, account_sid: sid, messaging_service_sid: mg, auth_token_enc: seal(token), verified_at: new Date().toISOString() });
  if (error) {
    if (error.code === '23505') throw new HttpError(409, 'That Messaging Service is already connected to another business.');
    throw error;
  }
  res.status(200).json({ connected: true, serviceName: service.friendly_name || null });
});
