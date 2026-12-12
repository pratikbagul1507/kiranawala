// Backend address. Empty in development (Vite proxies /api); on Vercel set VITE_API_URL to the backend URL.
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export async function api(path, { method = 'GET', body, form } = {}) {
  const opts = { method, credentials: 'include', headers: {} };
  if (form) opts.body = form;
  else if (body) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  let res;
  try { res = await fetch(`${API_URL}/api${path}`, opts); }
  catch { throw { message: 'Cannot reach the server. Is the backend running?', errors: {} }; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { status: res.status, message: data.message || (res.status >= 500 ? 'Server is not running. Please start the backend and database (start.bat), then try again.' : 'Something went wrong'), errors: data.errors || {} };
  return data;
}

export const img = (f) => (f ? `${API_URL}/uploads/${f}` : null);
export const rupee = (n) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export const strongPassword = (p = '') => p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9]/.test(p);
export const passwordScore = (p = '') => [p.length >= 8, /[a-z]/.test(p), /[A-Z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;

export const CATEGORY_EMOJI = {
  'Atta, Rice & Dal': '🌾', 'Oil & Ghee': '🛢️', 'Masala & Salt': '🧂', 'Sugar & Tea': '🍵', Dairy: '🥛',
  'Biscuits & Snacks': '🍪', Household: '🧼', 'Personal Care': '🧴', 'Dry Fruits': '🥜', Beverages: '🥤', 'Baby Care': '🍼', Vegetables: '🥬', Fruits: '🍎', 'Pooja & Stationery': '🪔', Other: '🛒',
};
export const CATEGORIES = Object.keys(CATEGORY_EMOJI);

export const STATUS_LABEL = {
  placed: 'Order placed', accepted: 'Accepted by shop', packed: 'Packed', ready: 'Ready for pickup',
  out_for_delivery: 'Out for delivery', delivered: 'Completed', cancelled: 'Cancelled',
};
export const stepsFor = (fulfilment) =>
  ['placed', 'accepted', 'packed', fulfilment === 'pickup' ? 'ready' : 'out_for_delivery', 'delivered'].map((k) => [k, STATUS_LABEL[k]]);

export const paymentText = (o) => {
  const part = o.paymentStatus === 'partial' ? `Half paid: ${rupee(o.amountPaid)} received, ${rupee(Math.round((o.total - o.amountPaid) * 100) / 100)} pending` : '';
  const paid = part || (o.paymentStatus === 'paid' ? 'Paid' : 'Payment pending');
  if (o.paymentMethod === 'cod') return `Offline · Cash ${o.fulfilment === 'pickup' ? 'at shop' : 'on delivery'} · ${paid}`;
  return `Online · ${o.paymentMethod === 'gpay' ? 'Google Pay' : 'PhonePe'} · Txn ${o.paymentRef || '-'} · ${part || (o.paymentStatus === 'paid' ? 'Paid' : 'To be verified')}`;
};

export const whatsappLink = (mobile, text) => `https://wa.me/91${mobile}?text=${encodeURIComponent(text)}`;
export const orderText = (o, who) => [
  `New order #${o._id.slice(-6).toUpperCase()}`, who,
  ...o.items.map((i) => `• ${i.name} (${i.unit}) x${i.qty} = Rs ${i.price * i.qty}`),
  `Total: Rs ${o.total}`, o.fulfilment === 'pickup' ? 'Self pickup' : `Home delivery: ${o.deliveryAddress}`, paymentText(o),
].join('\n');

export function distanceKm(a, b) {
  const r = (d) => (d * Math.PI) / 180;
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(x));
}
