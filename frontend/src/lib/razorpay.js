// Razorpay's payment window: UPI (apps and QR), debit card, credit card, netbanking.
import { api } from './api.js';

let loading;
const loadScript = () => (loading ||= new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = resolve;
  s.onerror = () => { loading = null; s.remove(); reject(new Error('Could not open the payment window. Check your internet.')); };
  document.body.appendChild(s);
}));

// Resolves true when paid, false when the customer closes the window.
export async function payOnline(orderId) {
  const [d] = await Promise.all([api(`/orders/${orderId}/razorpay`, { method: 'POST' }), loadScript()]);
  if (d.paid) return true;
  return new Promise((resolve, reject) => {
    new window.Razorpay({
      key: d.keyId, order_id: d.rzpOrderId, amount: d.amount, currency: 'INR',
      name: d.shopName, description: `KiranaWala order #${orderId.slice(-6).toUpperCase()}`,
      prefill: d.prefill, theme: { color: '#f4511e' },
      handler: (result) => api(`/orders/${orderId}/razorpay/verify`, { method: 'POST', body: result }).then(() => resolve(true), reject),
      modal: { ondismiss: () => resolve(false) },
    }).open();
  });
}
