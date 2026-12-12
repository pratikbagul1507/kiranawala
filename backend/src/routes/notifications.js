import { Router } from 'express';
import Notification from '../models/Notification.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const [items, unread] = await Promise.all([
      Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30).lean(),
      Notification.countDocuments({ user: req.user._id, read: false }),
    ]);
    res.json({ items, unread });
  } catch (e) { next(e); }
});

router.patch('/read-all', async (req, res, next) => {
  try { await Notification.updateMany({ user: req.user._id }, { read: true }); res.json({ ok: true }); } catch (e) { next(e); }
});

router.patch('/:id/read', async (req, res, next) => {
  try { await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { read: true }); res.json({ ok: true }); } catch (e) { next(e); }
});

export default router;
