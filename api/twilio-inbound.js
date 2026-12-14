// POST /api/twilio-inbound  (Twilio Messaging Service "incoming messages" webhook)
// Records STOP / START and marks customers who replied.
// Twilio's Advanced Opt-Out still blocks and confirms STOP on its side; this keeps ReviewJet in step.
import { handler, verifyTwilioWebhook, db, toE164, STOP_WORDS, START_WORDS, HttpError } from './_lib.js';

export default handler(async (req, res) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Use POST');
  const { businessId, params } = await verifyTwilioWebhook(req, '/api/twilio-inbound');
  const phone = toE164(params.From);
  const word = String(params.Body || '').trim().toUpperCase().replace(/[.!]+$/, '');
  const type = String(params.OptOutType || '').toUpperCase(); // set by Twilio Advanced Opt-Out

  if (phone) {
    if (type === 'STOP' || STOP_WORDS.includes(word)) {
      await db().from('rj_opt_outs').upsert({ business_id: businessId, phone, source: 'stop_keyword' }, { ignoreDuplicates: true });
      await db().from('rj_customers').update({ opted_out_at: new Date().toISOString(), status: 'opted_out' })
        .eq('business_id', businessId).eq('phone', phone).is('opted_out_at', null);
    } else if (type === 'START' || START_WORDS.includes(word)) {
      await db().from('rj_opt_outs').delete().eq('business_id', businessId).eq('phone', phone);
      await db().from('rj_customers').update({ opted_out_at: null, status: 'pending', consent: 'express', consent_note: 'Texted START', consent_at: new Date().toISOString() })
        .eq('business_id', businessId).eq('phone', phone);
    } else if (type !== 'HELP') {
      await db().from('rj_customers').update({ status: 'replied' })
        .eq('business_id', businessId).eq('phone', phone).is('opted_out_at', null);
    }
  }
  // Empty TwiML: Twilio sends its own STOP/START/HELP confirmations.
  res.setHeader('Content-Type', 'text/xml');
  res.status(200).send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
});
