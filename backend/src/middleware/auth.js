import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Admin from '../models/Admin.js';
import Shop from '../models/Shop.js';
import { access } from '../subscription.js';

const findAccount = async ({ id, role }) => {
  if (role !== 'admin') return User.findById(id).lean();
  const a = await Admin.findById(id).lean();
  return a && { _id: a._id, role: 'admin', firstName: 'Admin', lastName: '', email: a.email, mobile: a.mobile };
};

// closes owner actions when the shop is rejected, removed or not paid for
export async function requireOpenShop(req, res, next) {
  const shop = await Shop.findOne({ owner: req.user._id }).lean();
  if (!shop || access(shop).locked)
    return res.status(402).json({ message: 'Your shop is not active. Please check the Subscription page.' });
  next();
}

export const COOKIE = 'kirana_session';

// Same attributes for setting and clearing: a cross-site cookie (Vercel) is only removed if they match
export const cookieOptions = {
  httpOnly: true,
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', // none: frontend and API are on different Vercel domains
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

export function setSession(res, user) {
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies[COOKIE];
    if (!token) return res.status(401).json({ message: 'Please log in to continue.' });
    const user = await findAccount(jwt.verify(token, process.env.JWT_SECRET));
    if (!user) return res.status(401).json({ message: 'Session expired. Please log in again.' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Session expired. Please log in again.' });
  }
}

export const requireRole = (role) => (req, res, next) =>
  req.user?.role === role ? next() : res.status(403).json({ message: `Only ${role}s can do this.` });

// Login/registration are only for visitors who are not already logged in
export async function guestOnly(req, res, next) {
  try {
    if (await findAccount(jwt.verify(req.cookies[COOKIE], process.env.JWT_SECRET)))
      return res.status(409).json({ message: 'You are already logged in. Please log out first.' });
  } catch { /* no valid session */ }
  next();
}
