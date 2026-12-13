import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import compression from 'compression';
import bcrypt from 'bcryptjs';
import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import path from 'path';
import crypto from 'crypto';
import { HASH_COST } from './hash.js';
import { COOKIE } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import shopRoutes from './routes/shops.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import notificationRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';
import subscriptionRoutes from './routes/subscription.js';
import Admin from './models/Admin.js';
import Upload from './models/Upload.js';
import { connectDB } from '../config/db.js';
import { checkReminders } from './subscription.js';
import { catalog, CATALOG_DIR } from './catalog.js';
import { UPLOAD_DIR } from './middleware/upload.js';

const app = express();
app.set('trust proxy', 1); // behind Vercel's proxy: needed for rate limiting and secure cookies

// CLIENT_URL can hold one site or several, separated by commas
const allowed = (process.env.CLIENT_URL || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
// Allowed: CLIENT_URL, any https://*.vercel.app site, and localhost (any port)
function isAllowed(origin) {
  if (!origin || allowed.includes(origin)) return true;
  try {
    const { protocol, hostname } = new URL(origin);
    if (protocol === 'https:' && hostname.endsWith('.vercel.app')) return true;
    return protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1');
  } catch { return false; }
}
app.use(cors({
  origin: (origin, cb) => {
    const ok = isAllowed(origin);
    if (!ok) console.warn(`CORS blocked origin ${origin}. Set CLIENT_URL to exactly this address (allowed now: ${allowed.join(', ') || 'none'})`);
    cb(null, ok);
  },
  credentials: true,
}));
app.use(compression()); // smaller responses on mobile networks
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Connect to MongoDB once and reuse the connection between requests (serverless-friendly)
let ready;
export function connect() {
  ready ||= (async () => {
    await connectDB();
    // Vercel keeps quotes and spaces pasted around a value, so strip them (e.g. "'pass#word'" -> pass#word)
    const clean = (v = '') => v.trim().replace(/^(['"])(.*)\1$/s, '$2');
    const ADMIN_EMAIL = clean(process.env.ADMIN_EMAIL), ADMIN_MOBILE = clean(process.env.ADMIN_MOBILE), ADMIN_PASSWORD = clean(process.env.ADMIN_PASSWORD);
    if (ADMIN_EMAIL && ADMIN_PASSWORD) {
      // Hashing a password is slow, so do it only when the admin values in the environment have changed
      const key = crypto.createHmac('sha256', process.env.JWT_SECRET || '').update(`${ADMIN_EMAIL}|${ADMIN_MOBILE}|${ADMIN_PASSWORD}`).digest('hex');
      const email = ADMIN_EMAIL.toLowerCase();
      const current = await Admin.findOne({ email }).select('+envKey').lean();
      if (current?.envKey !== key)
        await Admin.updateOne({ email }, { mobile: ADMIN_MOBILE, password: await bcrypt.hash(ADMIN_PASSWORD, HASH_COST), envKey: key }, { upsert: true });
    }
    console.log('MongoDB connected');
  })().catch((e) => { ready = undefined; throw e; });
  return ready;
}
// These need no database, so they answer at once, even on a cold start
// health also starts the database connection (without waiting), so a ping wakes everything up
app.get('/api/health', (_req, res) => { connect().catch(() => {}); res.json({ status: 'ok' }); });
app.get('/api/catalog', (_req, res) => res.set('Cache-Control', 'public, max-age=3600').json({ items: catalog }));
app.use('/uploads/catalog', express.static(path.join(CATALOG_DIR, 'img'), { maxAge: '7d' }));
// A visitor with no login cookie is simply "not logged in" - no need to wait for the database
app.get('/api/auth/me', (req, res, next) => (req.cookies[COOKIE] ? next() : res.status(401).json({ message: 'Please log in to continue.' })));
app.post('/api/auth/logout', (req, res, next) => (req.cookies[COOKIE] ? next() : res.json({ message: 'Logged out' })));

app.use((_req, _res, next) => connect().then(() => next(), next));

app.get('/uploads/:name', async (req, res, next) => {
  try {
    const f = await Upload.findOne({ name: req.params.name }).lean();
    if (!f) return next();
    res.set('Cache-Control', 'public, max-age=31536000, immutable').type(f.type).send(f.data.buffer ? Buffer.from(f.data.buffer) : f.data);
  } catch (e) { next(e); }
});
app.use('/uploads', express.static(UPLOAD_DIR));
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.identifier || '').trim().toLowerCase()}`, message: { message: 'Too many attempts. Try again later.' } }));

app.use('/api/auth', authRoutes);
app.use('/api/shops', shopRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/subscription', subscriptionRoutes);

// Vercel Cron calls this once a day (a timer cannot run on serverless). Vercel sends CRON_SECRET as a Bearer token.
app.get('/api/cron/reminders', async (req, res, next) => {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ message: 'Unauthorized' });
    await checkReminders();
    res.json({ ok: true });
  } catch (e) { next(e); }
});

app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 400).json({ message: err.message || 'Server error' });
});

export default app;
