import Razorpay from 'razorpay';

const prices = { 1: 249, 3: 699, 6: 1349, 12: 2499 };
const reply = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });
  const { RAZORPAY_KEY_ID: key_id, RAZORPAY_KEY_SECRET: key_secret } = process.env;
  if (!key_id || !key_secret) return reply(500, { error: 'Payment not configured' });
  let body;
  try { body = JSON.parse(event.body) ?? {}; } catch { return reply(400, { error: 'Invalid JSON' }); }
  const inr = prices[body.planId];
  if (!inr) return reply(400, { error: 'Invalid plan' });
  const notes = Object.fromEntries(Object.entries({ ...body.notes, plan_months: body.planId }).slice(0, 15).map(([k, v]) => [k, String(v).slice(0, 256)]));
  try {
    const order = await new Razorpay({ key_id, key_secret }).orders.create({ amount: Math.round(inr * 100), currency: 'INR', receipt: `pmc_${Date.now()}`, notes });
    return reply(200, { order_id: order.id, amount: order.amount, currency: order.currency, key_id });
  } catch {
    return reply(502, { error: 'Could not create order' });
  }
};
