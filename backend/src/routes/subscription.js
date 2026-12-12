import { Router } from 'express';
import Shop from '../models/Shop.js';
import { getSettings, plans } from '../models/Settings.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { access, notifyAdmins } from '../subscription.js';

const router = Router();
router.use(requireAuth, requireRole('owner'));

router.get('/', async (req, res, next) => {
  try {
    const [shop, settings] = await Promise.all([Shop.findOne({ owner: req.user._id }), getSettings()]);
    res.json({ access: access(shop), plans: plans(settings), payNumber: settings.payNumber, claim: shop.paymentClaim?.txnId ? shop.paymentClaim : null });
  } catch (e) { next(e); }
});

// Owner says "I have paid"; admin verifies and sets the new end date
router.post('/claim', async (req, res, next) => {
  try {
    const settings = await getSettings();
    const plan = plans(settings).find((p) => p.id === req.body.plan);
    const txnId = String(req.body.txnId || '').trim().slice(0, 60);
    if (!plan) return res.status(400).json({ message: 'Select a plan' });
    if (txnId.length < 6) return res.status(400).json({ message: 'Enter the PhonePe transaction ID' });
    const shop = await Shop.findOne({ owner: req.user._id });
    shop.paymentClaim = { plan: plan.id, price: plan.price, txnId, at: new Date() };
    await shop.save();
    await notifyAdmins('Subscription payment received?', `${shop.name} (${shop.mobile}) says they paid Rs ${plan.price} for ${plan.label}. Txn ${txnId}. Please verify and renew.`);
    res.json({ message: 'Sent to admin for verification' });
  } catch (e) { next(e); }
});

export default router;
