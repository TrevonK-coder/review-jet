// POST /api/send  { customerId, kind: 'review' | 'followup' | 'offer' }
// Staff press Send: checks the member, then sends one text (all checks live in _send.js).
import { handler, requireUser, requireMember, db, HttpError, isUuid } from './_lib.js';
import { sendText } from './_send.js';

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

  const { status, messageId } = await sendText({ customer, kind, sentBy: user.id });
  res.status(200).json({ ok: true, status, messageId });
});
