import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Shop from '../models/Shop.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Notification from '../models/Notification.js';
import { getSettings, plans } from '../models/Settings.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { HASH_COST } from '../hash.js';
import { validateRegistration, strongPassword } from '../validate.js';
import { access, endOfDay, notify, showDate } from '../subscription.js';
import { uniqueSlug } from '../slug.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const files = upload.fields([{ name: 'qrPhonePe', maxCount: 1 }, { name: 'qrGPay', maxCount: 1 }, { name: 'shopImage', maxCount: 1 }]);
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const find = async (req, res) => {
  const shop = await Shop.findById(req.params.id);
  if (!shop) res.status(404).json({ message: 'Shop not found' });
  return shop;
};
const text = (v) => String(v ?? '').trim();

router.get('/shops', wrap(async (_req, res) => {
  const [shops, counts, settings] = await Promise.all([
    Shop.find().sort({ createdAt: -1 }).populate('owner', 'firstName lastName mobile email').lean(),
    Product.aggregate([{ $group: { _id: '$shop', n: { $sum: 1 } } }]),
    getSettings(),
  ]);
  const count = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  res.json({
    shops: shops.map((s) => ({ ...s, access: access(s), products: count[String(s._id)] || 0 })),
    settings: { payNumber: settings.payNumber, prices: settings.prices }, plans: plans(settings),
  });
}));

router.post('/shops', files, wrap(async (req, res) => {
  const b = req.body;
  const errors = validateRegistration(b, 'owner');
  if (Object.keys(errors).length) return res.status(400).json({ message: Object.values(errors)[0], errors });
  if (await User.exists({ $or: [{ email: b.email.toLowerCase() }, { mobile: b.mobile }] }))
    return res.status(409).json({ message: 'This email or mobile is already registered' });
  const owner = await User.create({ role: 'owner', firstName: text(b.firstName), lastName: text(b.lastName), mobile: b.mobile, email: b.email, password: await bcrypt.hash(b.password, HASH_COST) });
  const file = (k) => req.files?.[k]?.[0]?.filename;
  const shop = await Shop.create({
    owner: owner._id, name: text(b.shopName), slug: await uniqueSlug(b.shopName), address: text(b.shopAddress),
    city: text(b.city), state: text(b.state), pincode: text(b.pincode), email: owner.email, mobile: owner.mobile,
    location: { lat: +b.lat, lng: +b.lng }, qrPhonePe: file('qrPhonePe'), qrGPay: file('qrGPay'), image: file('shopImage'),
    approval: 'approved', billing: 'free',
  });
  res.status(201).json({ shop });
}));

router.put('/shops/:id', files, wrap(async (req, res) => {
  const shop = await find(req, res); if (!shop) return;
  const owner = await User.findById(shop.owner);
  const b = req.body;
  const need = ['shopName', 'shopAddress', 'firstName', 'lastName', 'mobile', 'email'].find((k) => !text(b[k]));
  if (need) return res.status(400).json({ message: `${need} is required` });
  if (!/^[6-9]\d{9}$/.test(b.mobile)) return res.status(400).json({ message: 'Enter a valid 10-digit mobile number' });
  if (b.password && !strongPassword(b.password)) return res.status(400).json({ message: 'New password is not strong enough' });
  const email = text(b.email).toLowerCase();
  if (await User.exists({ _id: { $ne: owner._id }, $or: [{ email }, { mobile: b.mobile }] }))
    return res.status(409).json({ message: 'This email or mobile belongs to another account' });

  Object.assign(owner, { firstName: text(b.firstName), lastName: text(b.lastName), mobile: b.mobile, email });
  if (b.password) owner.password = await bcrypt.hash(b.password, HASH_COST);
  await owner.save();
  Object.assign(shop, { name: text(b.shopName), address: text(b.shopAddress), city: text(b.city), state: text(b.state), pincode: text(b.pincode), mobile: b.mobile, email });
  if (b.lat && b.lng) shop.location = { lat: +b.lat, lng: +b.lng };
  for (const [field, key] of [['qrPhonePe', 'qrPhonePe'], ['qrGPay', 'qrGPay'], ['shopImage', 'image']])
    if (req.files?.[field]?.[0]) shop[key] = req.files[field][0].filename;
  await shop.save();
  res.json({ shop });
}));

// Shops with bills are only hidden (records stay); others are deleted completely
router.delete('/shops/:id', wrap(async (req, res) => {
  const shop = await find(req, res); if (!shop) return;
  if (await Order.exists({ shop: shop._id })) {
    shop.removed = true; await shop.save();
    return res.json({ message: 'Shop removed from the website. Its bills are kept, so you can restore it later.' });
  }
  await Promise.all([Product.deleteMany({ shop: shop._id }), Notification.deleteMany({ user: shop.owner }), User.deleteOne({ _id: shop.owner }), shop.deleteOne()]);
  res.json({ message: 'Shop and its owner account deleted.' });
}));

router.post('/shops/:id/restore', wrap(async (req, res) => {
  const shop = await find(req, res); if (!shop) return;
  shop.removed = false; await shop.save();
  res.json({ message: 'Shop restored' });
}));

// Verification: approve as free or as subscription shop
router.post('/shops/:id/approve', wrap(async (req, res) => {
  const shop = await find(req, res); if (!shop) return;
  const { billing } = req.body;
  if (!['free', 'paid'].includes(billing)) return res.status(400).json({ message: 'Choose free or subscription' });
  shop.approval = 'approved'; shop.billing = billing; shop.rejectReason = undefined;
  await shop.save();
  await notify(shop.owner, 'Shop verified', billing === 'free'
    ? `${shop.name} is verified and now live on KiranaWala - free of charge.`
    : `${shop.name} is verified. Pay for a subscription plan to put your shop online.`, billing === 'free' ? '/owner' : '/owner/subscription', shop.mobile);
  res.json({ message: 'Shop approved' });
}));

router.post('/shops/:id/reject', wrap(async (req, res) => {
  const shop = await find(req, res); if (!shop) return;
  const reason = text(req.body.reason).slice(0, 300);
  if (reason.length < 3) return res.status(400).json({ message: 'Write the reason' });
  shop.approval = 'rejected'; shop.rejectReason = reason;
  await shop.save();
  await notify(shop.owner, 'Verification failed', `${shop.name} was not approved. Reason: ${reason}`, '/owner/subscription', shop.mobile);
  res.json({ message: 'Shop rejected' });
}));

// Renew: the shop runs up to and including the selected date
router.post('/shops/:id/subscription', wrap(async (req, res) => {
  const shop = await find(req, res); if (!shop) return;
  const date = text(req.body.until);
  const until = /^\d{4}-\d{2}-\d{2}$/.test(date) ? endOfDay(date) : null;
  if (!until || isNaN(until) || until < new Date()) return res.status(400).json({ message: 'Select today or a future date' });
  Object.assign(shop, { approval: 'approved', billing: 'paid', subscriptionEnd: until, paymentClaim: undefined, lastReminder: '' });
  await shop.save();
  await notify(shop.owner, 'Subscription active', `Your shop ${shop.name} is active until ${showDate(until)}.`, '/owner', shop.mobile);
  res.json({ message: `Active until ${showDate(until)}` });
}));

router.post('/shops/:id/free', wrap(async (req, res) => {
  const shop = await find(req, res); if (!shop) return;
  Object.assign(shop, { approval: 'approved', billing: 'free', paymentClaim: undefined });
  await shop.save();
  await notify(shop.owner, 'Free listing', `${shop.name} can now use KiranaWala free of charge.`, '/owner', shop.mobile);
  res.json({ message: 'Shop is now free' });
}));

router.post('/shops/:id/stop', wrap(async (req, res) => {
  const shop = await find(req, res); if (!shop) return;
  Object.assign(shop, { billing: 'paid', subscriptionEnd: new Date(Date.now() - 1000) });
  await shop.save();
  await notify(shop.owner, 'Shop stopped', `${shop.name} is offline. Renew your subscription to continue.`, '/owner/subscription', shop.mobile);
  res.json({ message: 'Shop stopped until renewed' });
}));

router.post('/shops/:id/request-payment', wrap(async (req, res) => {
  const shop = await find(req, res); if (!shop) return;
  const settings = await getSettings();
  const list = plans(settings).map((p) => `${p.label} Rs ${p.price}`).join(', ');
  await notify(shop.owner, 'Subscription payment due', `Please pay for ${shop.name}. Plans: ${list}. PhonePe: ${settings.payNumber}. Then enter the transaction ID on the Subscription page.`, '/owner/subscription', shop.mobile);
  res.json({ message: 'Payment request sent' });
}));

router.put('/settings', wrap(async (req, res) => {
  const settings = await getSettings();
  const payNumber = text(req.body.payNumber);
  const prices = ['month', 'half', 'year'].map((k) => Number(req.body.prices?.[k]));
  if (!/^\d{9,10}$/.test(payNumber)) return res.status(400).json({ message: 'Enter the PhonePe number' });
  if (prices.some((p) => !(p > 0))) return res.status(400).json({ message: 'Every plan needs a price' });
  settings.payNumber = payNumber;
  settings.prices = { month: prices[0], half: prices[1], year: prices[2] };
  await settings.save();
  res.json({ message: 'Saved' });
}));

export default router;
