import { Router } from 'express';
import Product from '../models/Product.js';
import Shop from '../models/Shop.js';
import { requireAuth, requireRole, requireOpenShop } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { catalogById } from '../catalog.js';
import { notifyAdmins } from '../subscription.js';
import { readDelivery } from '../delivery.js';
import { readKeys } from '../razorpay.js';

const router = Router();
router.use(requireAuth, requireRole('owner'));
router.use((req, res, next) => (req.method === 'GET' ? next() : requireOpenShop(req, res, next).catch(next)));

const myShop = (req) => Shop.findOne({ owner: req.user._id });

function check(b, needImage, file) {
  const e = {};
  if (!b.name?.trim()) e.name = 'Product name is required';
  if (b.price === undefined || b.price === '' || isNaN(+b.price) || +b.price <= 0) e.price = 'Enter a valid price greater than 0';
  if (!b.unit?.trim()) e.unit = 'Quantity / unit is required (e.g. 500 g)';
  if (!b.category?.trim()) e.category = 'Category is required';
  if (needImage && !file) e.image = 'Product image is required';
  return e;
}

router.get('/', async (req, res, next) => {
  try {
    const shop = await myShop(req);
    res.json({ products: await Product.find({ shop: shop._id }).sort({ createdAt: -1 }).lean() });
  } catch (e) { next(e); }
});

router.post('/', upload.single('image'), async (req, res, next) => {
  try {
    const errors = check(req.body, true, req.file);
    if (Object.keys(errors).length) return res.status(400).json({ message: 'Please fix the highlighted fields', errors });
    const shop = await myShop(req);
    const p = await Product.create({
      shop: shop._id, name: req.body.name.trim(), category: req.body.category.trim(),
      unit: req.body.unit.trim(), price: +req.body.price, image: req.file.filename,
      loose: req.body.loose !== 'false',
    });
    res.status(201).json({ product: p });
  } catch (e) { next(e); }
});

// Set a price on a ready-made item: it appears in the shop (or its price is updated)
router.post('/catalog', async (req, res, next) => {
  try {
    const item = catalogById.get(req.body.catalogId);
    const price = Number(req.body.price);
    const unit = String(req.body.unit || item?.unit || '').trim().slice(0, 20);
    if (!item) return res.status(404).json({ message: 'Item not found' });
    if (!(price > 0) || price > 100000) return res.status(400).json({ message: 'Enter a price greater than 0' });
    const shop = await myShop(req);
    const product = await Product.findOneAndUpdate(
      { shop: shop._id, catalogId: item.id },
      { $set: { price, unit }, $setOnInsert: { name: item.name, category: item.category, image: `catalog/${item.image}`, loose: item.loose } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.json({ product });
  } catch (e) { next(e); }
});

// "Make my shop live": only now the admin is told about the shop
router.post('/shop/submit', async (req, res, next) => {
  try {
    const shop = await myShop(req);
    if (!(await Product.exists({ shop: shop._id }))) return res.status(400).json({ message: 'Set the price of at least one product first' });
    if (!['draft', 'rejected'].includes(shop.approval)) return res.status(400).json({ message: 'Your shop has already been sent' });
    shop.approval = 'pending';
    shop.rejectReason = undefined;
    await shop.save();
    await notifyAdmins('New shop to verify', `${shop.name} - ${req.user.firstName} ${req.user.lastName}, ${req.user.mobile}, ${shop.city || ''}. Please verify it.`);
    res.json({ message: 'Sent to admin' });
  } catch (e) { next(e); }
});

router.put('/:id', upload.single('image'), async (req, res, next) => {
  try {
    const errors = check(req.body, false);
    if (Object.keys(errors).length) return res.status(400).json({ message: 'Please fix the highlighted fields', errors });
    const shop = await myShop(req);
    const p = await Product.findOne({ _id: req.params.id, shop: shop._id });
    if (!p) return res.status(404).json({ message: 'Product not found' });
    Object.assign(p, { name: req.body.name.trim(), category: req.body.category.trim(), unit: req.body.unit.trim(), price: +req.body.price });
    if (req.body.inStock !== undefined) p.inStock = req.body.inStock === 'true' || req.body.inStock === true;
    if (req.body.loose !== undefined) p.loose = req.body.loose !== 'false';
    if (req.file) p.image = req.file.filename;
    await p.save();
    res.json({ product: p });
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const shop = await myShop(req);
    await Product.deleteOne({ _id: req.params.id, shop: shop._id });
    res.json({ message: 'Deleted' });
  } catch (e) { next(e); }
});

router.patch('/shop/open', async (req, res, next) => {
  try {
    const shop = await myShop(req);
    shop.isOpen = !!req.body.isOpen;
    await shop.save();
    res.json({ isOpen: shop.isOpen });
  } catch (e) { next(e); }
});

// Online payment keys (both empty = switch Razorpay off)
router.patch('/shop/payment', async (req, res, next) => {
  try {
    const { values, errors } = await readKeys(req.body);
    if (errors) return res.status(400).json({ message: Object.values(errors)[0], errors });
    await Shop.updateOne({ owner: req.user._id }, values.rzpKeyId ? values : { $unset: { rzpKeyId: 1, rzpSecret: 1 } });
    res.json({ rzpKeyId: values.rzpKeyId || '' });
  } catch (e) { next(e); }
});

// Delivery type, farthest distance and per-km charge (first 1 km is always free)
router.patch('/shop/delivery', async (req, res, next) => {
  try {
    const { values, errors } = readDelivery(req.body);
    if (errors) return res.status(400).json({ message: Object.values(errors)[0], errors });
    await Shop.updateOne({ owner: req.user._id }, values);
    res.json(values);
  } catch (e) { next(e); }
});

export default router;
