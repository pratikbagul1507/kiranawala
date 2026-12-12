import Shop from './models/Shop.js';
import Admin from './models/Admin.js';
import Notification from './models/Notification.js';
import { sendSms } from './sms.js';

export const WARN_DAYS = 5;
const IST = 5.5 * 3600 * 1000;
const dayNumber = (d) => Math.floor((new Date(d).getTime() + IST) / 86400000);
export const endOfDay = (yyyyMmDd) => new Date(`${yyyyMmDd}T23:59:59.999+05:30`);
export const showDate = (d) => new Date(d).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });

// status: pending | rejected | removed | free | active | expiring | expired | unpaid
export function access(shop) {
  const base = { billing: shop.billing, until: shop.subscriptionEnd || null, daysLeft: null };
  let status;
  if (shop.removed) status = 'removed';
  else if (shop.approval !== 'approved') status = shop.approval;
  else if (shop.billing === 'free') status = 'free';
  else if (!shop.subscriptionEnd) status = 'unpaid';
  else if (new Date(shop.subscriptionEnd) < new Date()) status = 'expired';
  else {
    base.daysLeft = dayNumber(shop.subscriptionEnd) - dayNumber(Date.now()); // 0 = last day
    status = base.daysLeft <= WARN_DAYS ? 'expiring' : 'active';
  }
  return {
    ...base, status,
    live: ['free', 'active', 'expiring'].includes(status), // visible to customers
    locked: ['removed', 'unpaid', 'expired'].includes(status), // owner pages closed
  };
}

// Mongo filter for shops customers are allowed to see
export const liveFilter = () => ({
  approval: 'approved',
  removed: { $ne: true },
  $and: [{ $or: [{ billing: 'free' }, { subscriptionEnd: { $gte: new Date() } }] }],
});

export async function notify(user, title, body, link, mobile) {
  await Notification.create({ user, title, body, link });
  if (mobile) sendSms(mobile, `KiranaWala: ${body}`);
}
export async function notifyAdmins(title, body, link = '/admin') {
  for (const a of await Admin.find()) await notify(a._id, title, body, link, a.mobile);
}

// Reminds owner and admin once a day during the last 5 days, and once after expiry
export async function checkReminders() {
  const shops = await Shop.find({ approval: 'approved', billing: 'paid', removed: { $ne: true }, subscriptionEnd: { $ne: null } });
  for (const shop of shops) {
    const a = access(shop);
    if (!['expiring', 'expired'].includes(a.status)) continue;
    const key = a.status === 'expired' ? `expired-${dayNumber(shop.subscriptionEnd)}` : `day-${dayNumber(Date.now())}`;
    // claim the reminder first so two checks cannot send it twice
    const claimed = await Shop.updateOne({ _id: shop._id, lastReminder: { $ne: key } }, { lastReminder: key });
    if (!claimed.modifiedCount) continue;
    const when = a.status === 'expired' ? `ended on ${showDate(shop.subscriptionEnd)}` : a.daysLeft === 0 ? 'ends today' : `ends in ${a.daysLeft} day(s), on ${showDate(shop.subscriptionEnd)}`;
    await notify(shop.owner, 'Subscription reminder', `Your subscription ${when}. Renew to keep your shop online.`, '/owner/subscription', shop.mobile);
    await notifyAdmins('Plan expiry alert', `${shop.name} (${shop.mobile}): subscription ${when}.`);
  }
}
