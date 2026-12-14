import { Router } from 'express';
import Order, { STATUSES } from '../models/Order.js';
import Product from '../models/Product.js';
import Shop from '../models/Shop.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import Upload from '../models/Upload.js';
import { looksRecent } from '../utr.js';
import { sendSms } from '../sms.js';
import { distanceKm } from '../geo.js';
import { options, feeFor } from '../delivery.js';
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
    : `ONLINE - ${o.paymentMethod === 'gpay' ? 'Google Pay' : 'PhonePe'} Txn ${o.paymentRef || '-'} (${o.paymentStatus})`;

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
    const { shopId, items = [], fulfilment, paymentMethod, deliveryAddress = '' } = req.body;
    const errors = {};
    if (!['delivery', 'pickup'].includes(fulfilment)) errors.fulfilment = 'Choose home delivery or self pickup';
    if (!['phonepe', 'gpay', 'cod'].includes(paymentMethod)) errors.paymentMethod = 'Select a payment method';
    if (fulfilment === 'delivery' && !deliveryAddress.trim()) errors.deliveryAddress = 'Delivery address is required';
    if (!items.length) errors.items = 'Your cart is empty';
    if (Object.keys(errors).length) return res.status(400).json({ message: 'Please fix the highlighted fields', errors });

    const shop = await Shop.findById(shopId);
    if (!shop) return res.status(404).json({ message: 'Shop not found' });
    if (!access(shop).live) return res.status(400).json({ message: 'This shop is not available right now' });
    if (!shop.isOpen) return res.status(400).json({ message: 'This shop is currently closed' });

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
      // the UTR is accepted only through /:id/proof, which checks it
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
    const order = await Order.findById(req.params.id).populate(populate).lean();
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const shop = req.user.role === 'owner' ? await Shop.findOne({ owner: req.user._id }) : null;
    const allowed = req.user.role === 'customer'
      ? String(order.customer?._id) === String(req.user._id)
      : String(order.shop._id) === String(shop?._id);
    if (!allowed) return res.status(403).json({ message: 'Not your order' });
    res.json({ order });
  } catch (e) { next(e); }
});

// Customer paid by QR and sends the UTR (and optionally the screenshot). The order is NOT marked paid:
// only the shop owner can do that, after seeing the money in their payment app.
router.post('/:id/proof', requireRole('customer'), upload.single('screenshot'), async (req, res, next) => {
  const refuse = async (message, status = 400) => {
    if (req.file) await Upload.deleteOne({ name: req.file.filename });
    return res.status(status).json({ message });
  };
  try {
    const utr = String(req.body.utr || '').replace(/\s/g, '');
    if (!/^\d{12}$/.test(utr) || /^(\d)\1{11}$/.test(utr) || utr === '123456789012')
      return refuse('Enter the 12-digit UTR number shown in your payment app');
    const order = await Order.findOne({ _id: req.params.id, customer: req.user._id, paymentMethod: { $in: ['phonepe', 'gpay'] }, paymentStatus: { $ne: 'paid' }, status: { $ne: 'cancelled' } });
    if (!order) return refuse('Payment proof cannot be sent for this order');
    if (await Order.exists({ _id: { $ne: order._id }, $or: [{ 'paymentProof.utr': utr }, { paymentRef: utr }] }))
      return refuse('This UTR number has already been used for another order. Send the UTR of this payment.');

    if (order.paymentProof?.image && req.file) await Upload.deleteOne({ name: order.paymentProof.image });
    order.paymentProof = {
      utr, image: req.file?.filename || order.paymentProof?.image, status: 'submitted', at: new Date(),
      warning: looksRecent(utr, order.createdAt) ? '' : 'The UTR does not look like a payment made after this order. Check very carefully.',
    };
    order.paymentRef = utr;
    try { await order.save(); }
    catch (e) { if (e.code === 11000) return refuse('This UTR number has already been used for another order.'); throw e; }

    const shop = await Shop.findById(order.shop);
    const body = `${req.user.firstName} ${req.user.lastName} says Rs ${order.total} is paid for order ${code(order)}. UTR ${utr}. Check your payment app, then accept or reject it.`;
    await Notification.create({ user: shop.owner, order: order._id, title: `Check payment ${code(order)}`, body });
    await sendSms(shop.mobile, `KiranaWala: ${body}`);
    res.json({ order });
  } catch (e) { next(e); }
});

// Owner checked the payment app: the money arrived, or it did not
router.post('/:id/proof/:decision', requireRole('owner'), async (req, res, next) => {
  try {
    const { decision } = req.params;
    if (!['accept', 'reject'].includes(decision)) return res.status(404).json({ message: 'Not found' });
    const shop = await Shop.findOne({ owner: req.user._id });
    const order = await Order.findOne({ _id: req.params.id, shop: shop._id, 'paymentProof.status': 'submitted', paymentStatus: { $ne: 'paid' } });
    if (!order) return res.status(400).json({ message: 'There is no payment waiting to be checked' });
    const id = code(order);
    let title, body;
    if (decision === 'accept') {
      order.payments.push({ amount: order.total - (order.amountPaid || 0), note: `UPI, UTR ${order.paymentProof.utr}` });
      order.set({ paymentStatus: 'paid', amountPaid: order.total, paidAt: new Date(), 'paymentProof.status': 'accepted' });
      [title, body] = [`Payment confirmed ${id}`, `${shop.name} received your Rs ${order.total} for order ${id}.`];
    } else {
      const reason = String(req.body.reason || '').trim().slice(0, 200) || 'The money has not reached the shop';
      order.set({ 'paymentProof.status': 'rejected', 'paymentProof.reason': reason });
      [title, body] = [`Payment not accepted ${id}`, `${shop.name}: ${reason}. Please pay and send the correct UTR for order ${id}.`];
    }
    await order.save();
    await Notification.create({ user: order.customer, order: order._id, title, body });
    const customer = await User.findById(order.customer);
    if (customer) await sendSms(customer.mobile, `KiranaWala: ${body}`);
    res.json({ order });
  } catch (e) { next(e); }
});

// Owner: every payment waiting to be checked, oldest first
router.get('/payments/pending', requireRole('owner'), async (req, res, next) => {
  try {
    const shop = await Shop.findOne({ owner: req.user._id }).lean();
    const list = await Order.find({ shop: shop._id, 'paymentProof.status': 'submitted', paymentStatus: { $ne: 'paid' } }).sort({ 'paymentProof.at': 1 }).lean();
    res.json({ orders: list.map((o) => ({
      _id: o._id, total: o.total, customerName: `${o.customerInfo?.firstName || ''} ${o.customerInfo?.lastName || ''}`.trim(),
      utr: o.paymentProof.utr, image: o.paymentProof.image, warning: o.paymentProof.warning, sentAt: o.paymentProof.at, cancelled: o.status === 'cancelled',
    })) });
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
