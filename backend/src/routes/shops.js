import { Router } from 'express';
import Shop from '../models/Shop.js';
import Product from '../models/Product.js';
import { requireAuth } from '../middleware/auth.js';
import { liveFilter } from '../subscription.js';

const router = Router();
router.use(requireAuth);

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// distance in km
const km = (a, b) => {
  const r = (d) => (d * Math.PI) / 180;
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(x));
};

router.get('/', async (req, res, next) => {
  try {
    const { q, state, city, pincode, openOnly } = req.query;
    const f = liveFilter();
    if (state) f.state = new RegExp(`^${esc(state)}$`, 'i');
    if (city) f.city = new RegExp(`^${esc(city)}$`, 'i');
    if (pincode) f.pincode = pincode;
    if (openOnly === 'true') f.isOpen = true;
    if (q) {
      const r = new RegExp(esc(q), 'i');
      f.$or = [{ name: r }, { area: r }, { city: r }, { address: r }, { state: r }, { pincode: r }];
    }
    let shops = (await Shop.find(f).select('-owner -email -paymentClaim -lastReminder').lean());
    const me = req.user.location;
    if (me) shops = shops.map((s) => ({ ...s, distanceKm: +km(me, s.location).toFixed(1) })).sort((a, b) => a.distanceKm - b.distanceKm);
    res.json({ shops });
  } catch (e) { next(e); }
});

router.get('/filters', async (_req, res, next) => {
  try {
    const [states, cities] = await Promise.all([Shop.distinct('state', liveFilter()), Shop.distinct('city', liveFilter())]);
    res.json({ states: states.filter(Boolean).sort(), cities: cities.filter(Boolean).sort() });
  } catch (e) { next(e); }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const shop = await Shop.findOne({ ...liveFilter(), slug: req.params.slug }).select('-owner -email -paymentClaim -lastReminder').lean();
    if (!shop) return res.status(404).json({ message: 'Shop not found' });
    const products = await Product.find({ shop: shop._id }).sort({ category: 1, name: 1 }).lean();
    res.json({ shop, products });
  } catch (e) { next(e); }
});

export default router;
