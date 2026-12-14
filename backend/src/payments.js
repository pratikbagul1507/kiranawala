// Marking online orders paid, after Razorpay confirms the money.
import Order from './models/Order.js';
import Shop from './models/Shop.js';
import Notification from './models/Notification.js';
import { sendSms } from './sms.js';
import { call, open } from './razorpay.js';

export async function shopKeys(shopId) {
  const shop = await Shop.findById(shopId).select('+rzpSecret').lean();
  return shop?.rzpKeyId && shop.rzpSecret ? { shop, keyId: shop.rzpKeyId, secret: open(shop.rzpSecret) } : null;
}

// Safe to call twice: only the first call records the money and sends the messages.
export async function markPaid(orderId, paymentId) {
  const found = await Order.findById(orderId).lean();
  const order = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: { $ne: 'paid' } },
    { paymentStatus: 'paid', amountPaid: found.total, paymentRef: paymentId, paidAt: new Date(), $push: { payments: { amount: found.total - (found.amountPaid || 0), note: 'Online (Razorpay)' } } },
    { returnDocument: 'after' }
  );
  if (!order) return;
  const shop = await Shop.findById(order.shop).lean();
  const id = `#${String(order._id).slice(-6).toUpperCase()}`;
  const late = order.status === 'cancelled' ? ' This order is cancelled - please refund it.' : '';
  const body = `Rs ${order.total} received online for order ${id} (Payment ${paymentId}).${late}`;
  await Notification.create({ user: shop.owner, order: order._id, title: `Payment received ${id}`, body });
  await Notification.create({ user: order.customer, order: order._id, title: 'Payment successful', body: `Rs ${order.total} paid to ${shop.name} for order ${id}.` });
  await sendSms(shop.mobile, `KiranaWala: ${body}`);
}

// If the customer closed the page right after paying, ask Razorpay whether the money arrived.
export async function syncPayment(order) {
  if (!order.rzpOrderId || order.paymentStatus === 'paid') return false;
  try {
    const k = await shopKeys(order.shop._id || order.shop);
    if (!k) return false;
    const paid = (await call(k.keyId, k.secret, `/orders/${order.rzpOrderId}/payments`)).items?.find((p) => p.status === 'captured');
    if (!paid) return false;
    await markPaid(order._id, paid.id);
    return true;
  } catch { return false; }
}
