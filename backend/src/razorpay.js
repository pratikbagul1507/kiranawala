// Razorpay: every shop uses its own keys, so the customer's money goes straight to that shop.
import crypto from 'crypto';

const API = () => process.env.RAZORPAY_API || 'https://api.razorpay.com/v1';

// The secret key is stored encrypted in the database
const vaultKey = () => crypto.createHash('sha256').update(`payments|${process.env.JWT_SECRET}`).digest();
export function seal(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', vaultKey(), iv);
  const data = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
}
export function open(sealed) {
  const [iv, tag, data] = sealed.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', vaultKey(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString('utf8');
}

export async function call(keyId, secret, path, body) {
  const r = await fetch(API() + path, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString('base64')}`, ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error?.description || 'Payment service error'), { rzpStatus: r.status });
  return data;
}

export function signatureOk(orderId, paymentId, signature, secret) {
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  const given = String(signature);
  return given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

// Checks the two keys typed by a shopkeeper. Returns { values } to save, or { errors }.
export async function readKeys(b) {
  const keyId = String(b.rzpKeyId || '').trim(), secret = String(b.rzpSecret || '').trim();
  if (!keyId && !secret) return { values: {} };
  if (!/^rzp_(test|live)_\w{8,}$/.test(keyId)) return { errors: { rzpKeyId: 'Key ID should look like rzp_test_... or rzp_live_...' } };
  if (!secret) return { errors: { rzpSecret: 'Enter the Key Secret also' } };
  try { await call(keyId, secret, '/payments?count=1'); }
  catch (e) { return { errors: { rzpSecret: e.rzpStatus === 401 ? 'Razorpay did not accept these keys. Copy both again.' : 'Could not check the keys with Razorpay. Try again.' } }; }
  return { values: { rzpKeyId: keyId, rzpSecret: seal(secret) } };
}
