import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Shop from '../models/Shop.js';
import Product from '../models/Product.js';
import Admin from '../models/Admin.js';
import { uniqueSlug } from '../slug.js';
import { LANGUAGES } from '../catalog.js';
import { access } from '../subscription.js';
import { upload } from '../middleware/upload.js';
import { requireAuth, guestOnly, setSession, COOKIE, cookieOptions } from '../middleware/auth.js';
import { validateRegistration } from '../validate.js';
import { readDelivery } from '../delivery.js';
import { readKeys } from '../razorpay.js';
import { HASH_COST, needsRehash } from '../hash.js';

const router = Router();

async function publicUser(user) {
  if (user.role === 'admin') return user;
  const u = { ...user };
  delete u.password;
  if (u.role === 'owner') {
    u.shop = await Shop.findOne({ owner: u._id }).lean();
    if (u.shop) {
      u.shop.access = access(u.shop);
      u.shop.hasProducts = !!(await Product.exists({ shop: u.shop._id })); // saves the app a second request at login
    }
  }
  return u;
}

async function register(req, res, role) {
  const b = req.body;
  const errors = validateRegistration(b, role);
  let delivery = {};
  let keys = {};
  if (role === 'owner') {
    const d = readDelivery(b);
    if (d.errors) Object.assign(errors, d.errors); else delivery = d.values;
    const k = await readKeys(b);
    if (k.errors) Object.assign(errors, k.errors); else keys = k.values;
    if (!req.files?.qrPhonePe?.[0]) errors.qrPhonePe = 'PhonePe QR image is required';
    if (!req.files?.qrGPay?.[0]) errors.qrGPay = 'Google Pay QR image is required';
  }
  if (Object.keys(errors).length) return res.status(400).json({ message: 'Please fix the highlighted fields', errors });

  const dup = await User.findOne({ $or: [{ email: b.email.toLowerCase() }, { mobile: b.mobile }] });
  if (dup) {
    const field = dup.email === b.email.toLowerCase() ? 'email' : 'mobile';
    return res.status(409).json({ message: 'Account already exists', errors: { [field]: `This ${field} is already registered` } });
  }

  const user = await User.create({
    role,
    firstName: b.firstName.trim(),
    lastName: b.lastName.trim(),
    mobile: b.mobile,
    email: b.email,
    password: await bcrypt.hash(b.password, HASH_COST),
    language: LANGUAGES.includes(b.language) ? b.language : 'en',
    ...(role === 'customer' && { address: b.address.trim(), location: { lat: +b.lat, lng: +b.lng } }),
  });

  if (role === 'owner') {
    await Shop.create({
      owner: user._id,
      name: b.shopName.trim(),
      slug: await uniqueSlug(b.shopName),
      address: b.shopAddress.trim(),
      area: b.area?.trim() || '',
      city: b.city?.trim() || '',
      state: b.state?.trim() || '',
      pincode: b.pincode?.trim() || '',
      email: user.email,
      mobile: user.mobile,
      location: { lat: +b.lat, lng: +b.lng },
      ...delivery,
      ...keys,
      image: req.files.shopImage?.[0]?.filename,
      qrPhonePe: req.files.qrPhonePe[0].filename,
      qrGPay: req.files.qrGPay[0].filename,
    });
  }
  // Registration does not log in — user is sent to the login page.
  res.status(201).json({ message: 'Registration successful. Please log in.' });
}

router.post('/register/owner', guestOnly, upload.fields([{ name: 'qrPhonePe', maxCount: 1 }, { name: 'qrGPay', maxCount: 1 }, { name: 'shopImage', maxCount: 1 }]), (req, res, next) =>
  register(req, res, 'owner').catch(next));
router.post('/register/customer', guestOnly, upload.none(), (req, res, next) => register(req, res, 'customer').catch(next));

router.post('/login', guestOnly, async (req, res, next) => {
  try {
    const { identifier = '', password = '' } = req.body;
    const errors = {};
    if (!identifier.trim()) errors.identifier = 'Enter your email or mobile number';
    if (!password) errors.password = 'Enter your password';
    if (Object.keys(errors).length) return res.status(400).json({ message: 'Please fix the highlighted fields', errors });

    const id = identifier.trim().toLowerCase();
    // admin first: the same mobile number may also have a shop or customer account
    const match = { $or: [{ email: id }, { mobile: id }] };
    const [admin, user] = await Promise.all([
      Admin.findOne(match).select('+password').lean(),
      User.findOne(match).select('+password').lean(),
    ]);
    if (admin && (await bcrypt.compare(password, admin.password))) {
      setSession(res, { _id: admin._id, role: 'admin' });
      return res.json({ user: { _id: admin._id, role: 'admin', firstName: 'Admin', lastName: '', email: admin.email } });
    }
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ message: 'Incorrect email/mobile or password', errors: { password: 'Incorrect email/mobile or password' } });
    // older accounts were hashed with a slower setting: upgrade it once, so their next logins are quicker
    if (needsRehash(user.password)) await User.updateOne({ _id: user._id }, { password: await bcrypt.hash(password, HASH_COST) });
    setSession(res, user);
    res.json({ user: await publicUser(user) });
  } catch (e) { next(e); }
});

router.post('/logout', (_req, res) => { res.clearCookie(COOKIE, cookieOptions); res.json({ message: 'Logged out' }); });
router.get('/me', requireAuth, async (req, res, next) => { try { res.json({ user: await publicUser(req.user) }); } catch (e) { next(e); } });

// Move the shop pin (owner) or the delivery pin (customer)
router.put('/location', requireAuth, async (req, res, next) => {
  try {
    const { lat, lng, address = '', area = '', city = '', state = '', pincode = '' } = req.body;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
      return res.status(400).json({ message: 'Please pin your location on the map' });
    if (!String(address).trim()) return res.status(400).json({ message: 'Address is required' });
    const data = { address: String(address).trim(), location: { lat, lng } };
    if (req.user.role === 'admin') return res.status(403).json({ message: 'Not available for admin' });
    if (req.user.role === 'owner')
      await Shop.updateOne({ owner: req.user._id }, { ...data, area: String(area), city: String(city), state: String(state), pincode: String(pincode) });
    else await User.updateOne({ _id: req.user._id }, data);
    res.json({ message: 'Location saved' });
  } catch (e) { next(e); }
});

router.put('/language', requireAuth, async (req, res, next) => {
  try {
    const { language } = req.body;
    if (!LANGUAGES.includes(language) || req.user.role === 'admin') return res.status(400).json({ message: 'Language not available' });
    await User.updateOne({ _id: req.user._id }, { language });
    res.json({ language });
  } catch (e) { next(e); }
});

export default router;
