// POST /api/twilio-status  (status callback set on every message we send)
import { handler, verifyTwilioWebhook, db, HttpError } from './_lib.js';

export default handler(async (req, res) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Use POST');
  const { businessId, params } = await verifyTwilioWebhook(req, '/api/twilio-status');
  const sid = String(params.MessageSid || params.SmsSid || '');
  const status = String(params.MessageStatus || params.SmsStatus || '').slice(0, 32);
  const errorCode = params.ErrorCode ? Number(params.ErrorCode) : null;
  if (sid && status) {
    const { data: msg } = await db().from('rj_messages')
      .update({ status, error_code: errorCode })
      .eq('business_id', businessId).eq('twilio_sid', sid)
      .select('customer_id').maybeSingle();
    if (msg?.customer_id && (status === 'failed' || status === 'undelivered')) {
      const { data: c } = await db().from('rj_customers').select('phone').eq('id', msg.customer_id).maybeSingle();
      if (errorCode === 21610 && c) {
        await db().from('rj_opt_outs').upsert({ business_id: businessId, phone: c.phone, source: 'carrier' }, { ignoreDuplicates: true });
      } else {
        await db().from('rj_customers').update({ status: 'failed' }).eq('id', msg.customer_id).is('opted_out_at', null);
      }
    }
  }
  res.status(204).end();
});
