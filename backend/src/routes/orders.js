import { Router } from 'express';
import Order, { STATUSES } from '../models/Order.js';
import Product from '../models/Product.js';
import Shop from '../models/Shop.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { sendSms } from '../sms.js';
import { distanceKm } from '../geo.js';
import { options, feeFor } from '../delivery.js';
import { call, signatureOk } from '../razorpay.js';
import { markPaid, shopKeys, syncPayment } from '../payments.js';
import { access } from '../subscription.js';
import { parseUnit, formatAmount, money, MIN, MAX } from '../measure.js';

const router = Router();
router.use(requireAuth);
router.use((req, res, next) => (req.user.role === 'admin' ? res.status(403).json({ message: 'Not available for admin' }) : next()));

const populate = [
  { path: 'shop', select: 'name slug address mobile email location qrPhonePe qrGPay upiId' },
  { path: 'customer', select: 'firstName lastName mobile email' },
];
const code = (o) => `#${String(o._id).slice(-6).toUpperCase()}`;
const payLine = (o) =>
  o.paymentMethod === 'cod'
    ? `OFFLINE - cash ${o.fulfilment === 'pickup' ? 'at shop' : 'on delivery'} (${o.paymentStatus})`
    : `ONLINE - ${o.paymentMethod === 'online' ? 'Razorpay' : o.paymentMethod === 'gpay' ? 'Google Pay' : 'PhonePe'} Txn ${o.paymentRef || '-'} (${o.paymentStatus})`;

// Message sent to the customer for each stage
function customerMessage(order, shopName) {
  const id = code(order);
  return {
    accepted: ['Order accepted', `${shopName} accepted your order ${id}.`],
    packed: ['Order packed', `Your order ${id} from ${shopName} is packed.`],
    ready: ['Order ready - come and collect', `Your order ${id} is ready at ${shopName}. Please come and collect it.`],
    out_for_delivery: ['Out for delivery', `Your order ${id} from ${shopName} is on the way.`],
    delivered: ['Order complete', `Your order ${id} from ${shopName} is complete. Thank you!`],
    cancelled: ['Order cancelled', `Your order ${id} was cancelled by ${shopName}. Reason: ${order.cancelReason}`],
  }[order.status];
}

async function informCustomer(order, shop) {
  const msg = customerMessage(order, shop.name);
  if (!msg) return false;
  const [title, body] = msg;
  await Notification.create({ user: order.customer, order: order._id, title, body });
  const customer = await User.findById(order.customer);
  if (customer) sendSms(customer.mobile, `KiranaWala: ${body}`);
  return true;
}

// Customer places an order (items re-priced server side)
router.post('/', requireRole('customer'), async (req, res, next) => {
  try {
    const { shopId, items = [], fulfilment, paymentMethod, paymentRef = '', deliveryAddress = '' } = req.body;
    const errors = {};
    if (!['delivery', 'pickup'].includes(fulfilment)) errors.fulfilment = 'Choose home delivery or self pickup';
    if (!['phonepe', 'gpay', 'cod', 'online'].includes(paymentMethod)) errors.paymentMethod = 'Select a payment method';
    if (fulfilment === 'delivery' && !deliveryAddress.trim()) errors.deliveryAddress = 'Delivery address is required';
    if (!items.length) errors.items = 'Your cart is empty';
    if (Object.keys(errors).length) return res.status(400).json({ message: 'Please fix the highlighted fields', errors });

    const shop = await Shop.findById(shopId);
    if (!shop) return res.status(404).json({ message: 'Shop not found' });
    if (!access(shop).live) return res.status(400).json({ message: 'This shop is not available right now' });
    if (!shop.isOpen) return res.status(400).json({ message: 'This shop is currently closed' });

    if (paymentMethod === 'online' && !shop.rzpKeyId) return res.status(400).json({ message: 'This shop does not accept card / online payment yet' });
    const opt = options(shop);
    let deliveryFee = 0;
    let away;
    if (fulfilment === 'pickup' && !opt.pickup) return res.status(400).json({ message: 'This shop does home delivery only' });
    if (fulfilment === 'delivery') {
      if (!opt.delivery) return res.status(400).json({ message: 'This shop offers self pickup only' });
      away = req.user.location?.lat !== undefined ? distanceKm(shop.location, req.user.location) : Infinity;
      if (away > opt.maxKm)
        return res.status(400).json({ message: `Home delivery is available only within ${opt.maxKm} km of the shop.${opt.pickup ? ' Choose self pickup.' : ''}` });
      deliveryFee = feeFor(shop, away);
    }

    const products = await Product.find({ _id: { $in: items.map((i) => i.productId) }, shop: shop._id });
    const lines = [];
    for (const i of items) {
      const p = products.find((x) => String(x._id) === String(i.productId));
      if (!p || !p.inStock) return res.status(400).json({ message: `${p?.name || 'An item'} is unavailable` });
      const m = p.loose !== false ? parseUnit(p.unit) : null;
      const line = { product: p._id, name: p.name, image: p.image };
      if (m) {
        const amount = Math.round(Number(i.amount));
        if (!(amount >= MIN[m.type] && amount <= MAX))
          return res.status(400).json({ message: `${p.name}: choose at least ${formatAmount(MIN[m.type], m.type)}` });
        lines.push({ ...line, unit: formatAmount(amount, m.type), price: money((p.price * amount) / m.base), qty: 1 });
      } else {
        const qty = Math.max(1, Math.min(50, parseInt(i.qty) || 1));
        lines.push({ ...line, unit: p.unit, price: p.price, qty });
      }
    }
    const total = money(lines.reduce((sum, l) => sum + l.price * l.qty, 0) + deliveryFee);
    const order = await Order.create({
      customer: req.user._id, shop: shop._id, items: lines, total, fulfilment, paymentMethod,
      deliveryFee, ...(away !== undefined && { distanceKm: +away.toFixed(1) }),
      paymentRef: ['cod', 'online'].includes(paymentMethod) ? '' : String(paymentRef).trim(),
      ...(fulfilment === 'delivery' && { deliveryAddress: deliveryAddress.trim(), deliveryLocation: req.user.location }),
      history: [{ status: 'placed' }],
      customerInfo: { firstName: req.user.firstName, lastName: req.user.lastName, mobile: req.user.mobile, email: req.user.email },
      shopInfo: { name: shop.name, mobile: shop.mobile, email: shop.email, address: shop.address },
    });

    // Tell the owner straight away: website notification + text message
    const name = `${req.user.firstName} ${req.user.lastName}`;
    const how = fulfilment === 'pickup' ? 'SELF PICKUP' : 'HOME DELIVERY';
    const list = lines.map((l) => `${l.name} (${l.unit}) x${l.qty}`).join(', ');
    await Notification.create({
      user: shop.owner, order: order._id,
      title: `New order ${code(order)} - Rs ${total}`,
      body: `${name} (${req.user.mobile}) | ${how} | ${payLine(order)} | ${list}`,
    });
    sendSms(shop.mobile, [
      `KiranaWala new order ${code(order)}`,
      `${name}, ${req.user.mobile}`,
      list,
      `Total Rs ${total}${deliveryFee ? ` (incl. delivery Rs ${deliveryFee}, ${order.distanceKm} km)` : ''}. ${how}`,
      payLine(order),
      fulfilment === 'delivery' ? order.deliveryAddress : '',
    ].filter(Boolean).join('\n'));

    res.status(201).json({ order });
  } catch (e) { next(e); }
});

// List: customer sees own, owner sees orders of own shop
router.get('/', async (req, res, next) => {
  try {
    let filter;
    if (req.user.role === 'customer') filter = { customer: req.user._id };
    else filter = { shop: (await Shop.findOne({ owner: req.user._id }))._id };
    const orders = await Order.find(filter).sort({ createdAt: -1 }).populate(populate).lean();
    orders.forEach((x) => { x.customer ||= x.customerInfo; x.shop ||= x.shopInfo; });
    res.json({ orders });
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    let order = await Order.findById(req.params.id).populate(populate).lean();
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const shop = req.user.role === 'owner' ? await Shop.findOne({ owner: req.user._id }) : null;
    const allowed = req.user.role === 'customer'
      ? String(order.customer?._id) === String(req.user._id)
      : String(order.shop._id) === String(shop?._id);
    if (!allowed) return res.status(403).json({ message: 'Not your order' });
    if (await syncPayment(order)) order = await Order.findById(req.params.id).populate(populate).lean();
    res.json({ order });
  } catch (e) { next(e); }
});

// Customer paid in PhonePe / Google Pay and sends the transaction ID; the owner is told to check it
router.patch('/:id/ref', requireRole('customer'), async (req, res, next) => {
  try {
    const paymentRef = String(req.body.paymentRef || '').trim().slice(0, 40);
    if (paymentRef.length < 6) return res.status(400).json({ message: 'Enter the transaction ID shown in the payment app' });
    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, customer: req.user._id, paymentMethod: { $ne: 'cod' }, paymentStatus: { $ne: 'paid' }, status: { $ne: 'cancelled' } },
      { paymentRef },
      { returnDocument: 'after' }
    );
    if (!order) return res.status(400).json({ message: 'The transaction ID cannot be changed for this order' });
    const shop = await Shop.findById(order.shop);
    const body = `${req.user.firstName} ${req.user.lastName} says Rs ${order.total} is paid for order ${code(order)}. Txn ${paymentRef}. Please check it in your payment app.`;
    await Notification.create({ user: shop.owner, order: order._id, title: `Payment sent for ${code(order)}`, body });
    sendSms(shop.mobile, `KiranaWala: ${body}`);
    res.json({ order });
  } catch (e) { next(e); }
});

// Online payment through the shop's Razorpay account: step 1, open a payment for this order
router.post('/:id/razorpay', requireRole('customer'), async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, customer: req.user._id, paymentMethod: 'online', paymentStatus: { $ne: 'paid' }, status: { $ne: 'cancelled' } });
    if (!order) return res.status(400).json({ message: 'This order cannot be paid online' });
    const k = await shopKeys(order.shop);
    if (!k) return res.status(400).json({ message: 'This shop has switched off online payment' });
    if (await syncPayment(order)) return res.json({ paid: true });
    const amount = Math.round(order.total * 100); // paise
    if (!order.rzpOrderId) {
      order.rzpOrderId = (await call(k.keyId, k.secret, '/orders', { amount, currency: 'INR', receipt: String(order._id), payment_capture: 1 })).id;
      await order.save();
    }
    res.json({ keyId: k.keyId, rzpOrderId: order.rzpOrderId, amount, shopName: k.shop.name, prefill: { name: `${req.user.firstName} ${req.user.lastName}`, email: req.user.email, contact: req.user.mobile } });
  } catch (e) { next(e); }
});

// step 2: the payment window returns a signature, which proves the payment is genuine
router.post('/:id/razorpay/verify', requireRole('customer'), async (req, res, next) => {
  try {
    const { razorpay_payment_id: paymentId = '', razorpay_signature: signature = '' } = req.body;
    const order = await Order.findOne({ _id: req.params.id, customer: req.user._id }).lean();
    const k = order?.rzpOrderId && await shopKeys(order.shop);
    if (!k || !signatureOk(order.rzpOrderId, paymentId, signature, k.secret))
      return res.status(400).json({ message: 'The payment could not be verified. If money was deducted, contact the shop.' });
    await markPaid(order._id, String(paymentId));
    res.json({ paid: true });
  } catch (e) { next(e); }
});

// Customer cancels an order (reason required); the owner is told why
router.patch('/:id/cancel', requireRole('customer'), async (req, res, next) => {
  try {
    const reason = String(req.body.reason || '').trim().slice(0, 300);
    if (reason.length < 3) return res.status(400).json({ message: 'Please write the reason for cancelling' });
    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, customer: req.user._id, status: { $in: ['placed', 'accepted', 'packed', 'ready'] } },
      { status: 'cancelled', cancelReason: reason, cancelledBy: 'customer', $push: { history: { status: 'cancelled' } } },
      { new: true }
    );
    if (!order) return res.status(400).json({ message: 'This order can no longer be cancelled' });
    const shop = await Shop.findById(order.shop);
    const name = `${req.user.firstName} ${req.user.lastName}`;
    const refund = order.paymentMethod !== 'cod' && order.paymentRef ? ` Paid online (Txn ${order.paymentRef}) - check and refund.` : '';
    const body = `${name} (${req.user.mobile}) cancelled order ${code(order)} of Rs ${order.total}. Reason: ${reason}.${refund}`;
    await Notification.create({ user: shop.owner, order: order._id, title: `Order ${code(order)} cancelled`, body });
    sendSms(shop.mobile, `KiranaWala: ${body}`);
    res.json({ order });
  } catch (e) { next(e); }
});

const myOrder = async (req) => {
  const shop = await Shop.findOne({ owner: req.user._id });
  return { shop, order: await Order.findOne({ _id: req.params.id, shop: shop._id }) };
};

// Owner moves the order through its stages
router.patch('/:id/status', requireRole('owner'), async (req, res, next) => {
  try {
    const { status } = req.body;
    const { shop, order } = await myOrder(req);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const wrongType = (status === 'ready' && order.fulfilment !== 'pickup') || (status === 'out_for_delivery' && order.fulfilment === 'pickup');
    if (!STATUSES.includes(status) || wrongType) return res.status(400).json({ message: 'Invalid status' });
    if (['delivered', 'cancelled'].includes(order.status)) return res.status(400).json({ message: 'This order is already closed' });
    if (status === 'cancelled') {
      const reason = String(req.body.reason || '').trim().slice(0, 300);
      if (reason.length < 3) return res.status(400).json({ message: 'Please write the reason for cancelling' });
      order.cancelReason = reason;
      order.cancelledBy = 'owner';
    }
    order.status = status;
    order.history.push({ status });
    await order.save();
    await informCustomer(order, shop);
    res.json({ order });
  } catch (e) { next(e); }
});

// "Inform customer" button: send the current status again
router.post('/:id/notify', requireRole('owner'), async (req, res, next) => {
  try {
    const { shop, order } = await myOrder(req);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!(await informCustomer(order, shop))) return res.status(400).json({ message: 'Accept the order first' });
    res.json({ message: 'Customer informed' });
  } catch (e) { next(e); }
});

// ---- Money: only after the customer has got the goods, and locked once fully paid ----
async function openBill(req, res) {
  const { shop, order } = await myOrder(req);
  if (!order) res.status(404).json({ message: 'Order not found' });
  else if (order.status !== 'delivered') res.status(400).json({ message: 'Complete the order first, then record the money' });
  else if (order.paymentStatus === 'paid') res.status(400).json({ message: 'This bill is fully paid and can no longer be changed' });
  else return { shop, order };
  return null;
}

// saves only if nobody else changed the bill in the meantime (double click, two tabs)
async function saveMoney(res, order, amountPaid, payments, status) {
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: { $ne: 'paid' }, payments: { $size: order.payments.length } },
    { amountPaid, payments, paymentStatus: status, ...(status === 'paid' && { paidAt: new Date() }) },
    { new: true }
  );
  if (!updated) res.status(409).json({ message: 'The bill just changed. Please check and try again.' });
  return updated;
}

async function receive(req, res, next, full) {
  try {
    const bill = await openBill(req, res);
    if (!bill) return;
    const { shop, order } = bill;
    const remaining = money(order.total - order.amountPaid);
    const amount = full ? remaining : money(Number(req.body.amount));
    if (!(amount > 0)) return res.status(400).json({ message: 'Enter the amount received' });
    if (amount > remaining) return res.status(400).json({ message: `Only Rs ${remaining} is pending on this bill` });
    const amountPaid = money(order.amountPaid + amount);
    const left = money(order.total - amountPaid);
    const note = String(req.body?.note || '').trim().slice(0, 100);
    const updated = await saveMoney(res, order, amountPaid, [...order.payments, { amount, note }], left <= 0 ? 'paid' : 'partial');
    if (!updated) return;
    const body = `${shop.name} received Rs ${amount} for order ${code(order)}. Paid Rs ${amountPaid} of Rs ${order.total}. ${left > 0 ? `Pending Rs ${left}.` : 'Fully PAID.'}`;
    await Notification.create({ user: order.customer, order: order._id, title: left > 0 ? 'Part payment received' : 'Payment completed', body });
    const customer = await User.findById(order.customer);
    if (customer) sendSms(customer.mobile, `KiranaWala: ${body}`);
    res.json({ order: updated });
  } catch (e) { next(e); }
}

router.patch('/:id/paid', requireRole('owner'), (req, res, next) => receive(req, res, next, true));
router.post('/:id/payments', requireRole('owner'), (req, res, next) => receive(req, res, next, false));

// correct a wrong cash-book entry (only while the bill is not fully paid)
router.delete('/:id/payments/last', requireRole('owner'), async (req, res, next) => {
  try {
    const bill = await openBill(req, res);
    if (!bill) return;
    const { shop, order } = bill;
    if (!order.payments.length) return res.status(400).json({ message: 'There is no entry to remove' });
    const payments = order.payments.slice(0, -1);
    const removed = order.payments.at(-1).amount;
    const amountPaid = money(payments.reduce((sum, p) => sum + p.amount, 0));
    const updated = await saveMoney(res, order, amountPaid, payments, amountPaid > 0 ? 'partial' : 'pending');
    if (!updated) return;
    await Notification.create({ user: order.customer, order: order._id, title: 'Bill corrected', body: `${shop.name} removed a Rs ${removed} entry on order ${code(order)}. Paid Rs ${amountPaid} of Rs ${order.total}.` });
    res.json({ order: updated });
  } catch (e) { next(e); }
});

export default router;
