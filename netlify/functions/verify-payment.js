import crypto from 'node:crypto';

const reply = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return reply(500, { verified: false });
  let body;
  try { body = JSON.parse(event.body) ?? {}; } catch { return reply(400, { verified: false }); }
  const { razorpay_order_id: order, razorpay_payment_id: payment, razorpay_signature: signature } = body;
  if (![order, payment, signature].every((v) => typeof v === 'string' && v)) return reply(400, { verified: false });
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(`${order}|${payment}`).digest('hex'));
  const given = Buffer.from(signature);
  const verified = expected.length === given.length && crypto.timingSafeEqual(expected, given);
  return reply(verified ? 200 : 400, { verified });
};
