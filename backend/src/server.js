import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import shopRoutes from './routes/shops.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import notificationRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';
import subscriptionRoutes from './routes/subscription.js';
import Admin from './models/Admin.js';
import { checkReminders } from './subscription.js';
import path from 'path';
import { catalog, CATALOG_DIR } from './catalog.js';
import { UPLOAD_DIR } from './middleware/upload.js';

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use('/uploads/catalog', express.static(path.join(CATALOG_DIR, 'img'), { maxAge: '1d' }));
app.use('/uploads', express.static(UPLOAD_DIR));
app.get('/api/catalog', (_req, res) => res.json({ items: catalog }));
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: { message: 'Too many attempts. Try again later.' } }));

app.use('/api/auth', authRoutes);
app.use('/api/shops', shopRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 400).json({ message: err.message || 'Server error' });
});

await mongoose.connect(process.env.MONGO_URI);
console.log('MongoDB connected');

const { ADMIN_EMAIL, ADMIN_MOBILE, ADMIN_PASSWORD } = process.env;
if (ADMIN_EMAIL && ADMIN_PASSWORD)
  await Admin.updateOne({ email: ADMIN_EMAIL.toLowerCase() }, { mobile: ADMIN_MOBILE, password: await bcrypt.hash(ADMIN_PASSWORD, 12) }, { upsert: true });

const remind = () => checkReminders().catch((e) => console.error('Reminder check failed:', e.message));
remind();
setInterval(remind, 60 * 60 * 1000);
app.listen(process.env.PORT, () => console.log(`API on http://localhost:${process.env.PORT}`));
