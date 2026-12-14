// POST /api/send  { customerId, kind: 'review' | 'followup' | 'offer' }
// Sends one text through the business's own Twilio Messaging Service.
import {
  handler, requireUser, requireMember, db, unseal, twilioSend, publicUrl, shortCode, localHour, HttpError, isUuid,
} from './_lib.js';

const DAILY_CAP = 300;            // per business, protects against accidents
const QUIET_START = 21;           // no texts from 9 PM...
const QUIET_END = 8;              // ...to 8 AM, business local time
const FOLLOWUP_AFTER_DAYS = 3;
const OFFER_EVERY_DAYS = 30;
const IMPLIED_CONSENT_DAYS = 730; // CASL: implied consent from a purchase lasts 2 years
const DAY = 86400000;

function fill(template, { customer, business, link }) {
  const first = customer.name.split(/\s+/)[0];
  let body = template
    .replace(/\[Customer Name\]/g, first)
    .replace(/\[Business Name\]/g, business.name);
  if (link) body = body.includes('[Link]') ? body.replace(/\[Link\]/g, link) : `${body} ${link}`;
  else body = body.replace(/\s*\[Link\]/g, '');
  return `${body}\n${business.name}, ${business.contact_line}. Reply STOP to opt out.`;
}

export default handler(async (req, res) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Use POST');
  const user = await requireUser(req);
  const { customerId, kind } = req.body || {};
  if (!isUuid(customerId)) throw new HttpError(400, 'Missing customer.');
  if (!['review', 'followup', 'offer'].includes(kind)) throw new HttpError(400, 'Unknown message type.');

  const { data: customer, error: cErr } = await db().from('rj_customers').select('*').eq('id', customerId).maybeSingle();
  if (cErr) throw cErr;
  if (!customer) throw new HttpError(404, 'Customer not found.');
  await requireMember(user.id, customer.business_id);

  const [{ data: business, error: bErr }, { data: tw, error: tErr }, { data: optOut }] = await Promise.all([
    db().from('rj_businesses').select('*').eq('id', customer.business_id).single(),
    db().from('rj_twilio').select('*').eq('business_id', customer.business_id).maybeSingle(),
    db().from('rj_opt_outs').select('phone').eq('business_id', customer.business_id).eq('phone', customer.phone).maybeSingle(),
  ]);
  if (bErr) throw bErr;
  if (tErr) throw tErr;

  // ---- compliance and sanity checks ----
  if (customer.opted_out_at || optOut) throw new HttpError(409, `${customer.name} has opted out of texts.`);
  if (!tw) throw new HttpError(409, 'Connect your Twilio account in Settings first.');
  if (!business.contact_line) throw new HttpError(409, 'Add the contact line for texts in Settings first (required by Canadian law).');
  if (kind !== 'offer' && !business.place_id) throw new HttpError(409, 'Add your Google Place ID in Settings first.');
  if (customer.consent === 'implied' && Date.now() - new Date(customer.last_visit_at).getTime() > IMPLIED_CONSENT_DAYS * DAY) {
    throw new HttpError(409, `Implied consent for ${customer.name} has expired (no visit in 2 years). Ask them again.`);
  }
  if (kind === 'offer') {
    if (business.plan !== 'pro') throw new HttpError(403, 'Offers are part of the Pro plan.');
    if (customer.consent !== 'express') throw new HttpError(409, `Offers need ${customer.name}'s express consent to marketing texts.`);
    if (customer.visit_count < 2) throw new HttpError(409, 'Offers are for returning clients.');
  }

  const hour = localHour(business.timezone);
  if (hour >= QUIET_START || hour < QUIET_END) {
    throw new HttpError(409, 'Texts are paused between 9 PM and 8 AM. Try again in the morning.');
  }

  const { data: history, error: hErr } = await db()
    .from('rj_messages').select('kind, created_at, status').eq('customer_id', customer.id)
    .gte('created_at', new Date(new Date(customer.last_visit_at).getTime() - 60000).toISOString())
    .order('created_at', { ascending: false });
  if (hErr) throw hErr;
  const sentThisVisit = (k) => (history || []).find((m) => m.kind === k && !['failed', 'undelivered'].includes(m.status));
  if (kind === 'review' && sentThisVisit('review')) throw new HttpError(409, 'A review request was already sent for this visit.');
  if (kind === 'followup') {
    const first = sentThisVisit('review');
    if (!first) throw new HttpError(409, 'Send the review request first.');
    if (sentThisVisit('followup')) throw new HttpError(409, 'Only one follow-up per visit.');
    if (Date.now() - new Date(first.created_at).getTime() < FOLLOWUP_AFTER_DAYS * DAY) {
      throw new HttpError(409, `Follow-ups unlock ${FOLLOWUP_AFTER_DAYS} days after the review request.`);
    }
  }
  if (kind === 'offer') {
    const { data: lastOffer } = await db().from('rj_messages').select('created_at').eq('customer_id', customer.id)
      .eq('kind', 'offer').gte('created_at', new Date(Date.now() - OFFER_EVERY_DAYS * DAY).toISOString()).limit(1);
    if (lastOffer?.length) throw new HttpError(409, `One offer per customer every ${OFFER_EVERY_DAYS} days.`);
  }

  const { count, error: capErr } = await db().from('rj_messages').select('id', { count: 'exact', head: true })
    .eq('business_id', business.id).gte('created_at', new Date(Date.now() - DAY).toISOString());
  if (capErr) throw capErr;
  if ((count || 0) >= DAILY_CAP) throw new HttpError(429, `Daily limit of ${DAILY_CAP} texts reached.`);

  // ---- tracked link ----
  const target = kind === 'offer'
    ? business.offer_url
    : `https://search.google.com/local/writereview?placeid=${encodeURIComponent(business.place_id)}`;
  let link = null;
  let code = null;
  if (target) {
    code = shortCode();
    const { error } = await db().from('rj_links').insert({ code, business_id: business.id, customer_id: customer.id, kind, target_url: target });
    if (error) throw error;
    link = `${publicUrl()}/r/${code}`;
  }

  const template = kind === 'offer'
    ? business.offer_template
    : kind === 'followup'
      ? 'Hi [Customer Name], a quick reminder from [Business Name]: your review would mean a lot to us. [Link]'
      : business.review_template;
  const body = fill(template, { customer, business, link });

  const { data: msg, error: mErr } = await db().from('rj_messages')
    .insert({ business_id: business.id, customer_id: customer.id, kind, body, sent_by: user.id, status: 'sending' })
    .select('id').single();
  if (mErr) throw mErr;
  if (code) await db().from('rj_links').update({ message_id: msg.id }).eq('code', code);

  const result = await twilioSend({
    accountSid: tw.account_sid,
    authToken: unseal(tw.auth_token_enc),
    serviceSid: tw.messaging_service_sid,
    to: customer.phone,
    body,
    statusCallback: `${publicUrl()}/api/twilio-status`,
  });

  if (!result.ok) {
    const code21610 = result.data?.code === 21610; // recipient replied STOP earlier
    await db().from('rj_messages').update({ status: 'failed', error_code: result.data?.code || null }).eq('id', msg.id);
    if (code21610) {
      await db().from('rj_opt_outs').upsert({ business_id: business.id, phone: customer.phone, source: 'carrier' }, { ignoreDuplicates: true });
      throw new HttpError(409, `${customer.name} has opted out of texts from this number.`);
    }
    await db().from('rj_customers').update({ status: 'failed' }).eq('id', customer.id);
    throw new HttpError(502, `Twilio did not send it: ${result.data?.message || 'error ' + result.status}`);
  }

  await db().from('rj_messages').update({ twilio_sid: result.data.sid, status: result.data.status || 'queued' }).eq('id', msg.id);
  const status = kind === 'review' ? 'sent' : kind === 'followup' ? 'follow_up_sent' : 'offer_sent';
  await db().from('rj_customers').update({ status, last_sent_at: new Date().toISOString() }).eq('id', customer.id);

  res.status(200).json({ ok: true, status, messageId: msg.id });
});
