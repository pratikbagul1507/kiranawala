import { distanceKm } from './api.js';

export const FREE_KM = 1;

export function deliveryOptions(shop) {
  const mode = ['pickup', 'delivery', 'both'].includes(shop?.deliveryMode) ? shop.deliveryMode : 'both';
  const maxKm = shop?.deliveryRadiusKm || 0;
  return { pickup: mode !== 'delivery', delivery: mode !== 'pickup' && maxKm > 0, maxKm, perKm: shop?.perKmRate || 0 };
}

export const feeFor = (shop, km) => (km <= FREE_KM ? 0 : Math.round((km - FREE_KM) * deliveryOptions(shop).perKm));

export const kmBetween = (shop, loc) => (shop?.location && loc?.lat !== undefined ? distanceKm(shop.location, loc) : null);

// one-line summary of what the shop offers
export function offerText(shop) {
  const o = deliveryOptions(shop);
  if (!o.delivery) return '🚶 Self pickup only';
  const charge = o.perKm > 0 ? `Free within ${FREE_KM} km, then ₹${o.perKm}/km` : 'Free home delivery';
  return `${o.pickup ? '🚶 Pickup + ' : ''}🛵 ${charge} (up to ${o.maxKm} km)`;
}

// explains how a fee was worked out
export function feeBreakdown(shop, km) {
  const { perKm } = deliveryOptions(shop);
  if (km <= FREE_KM) return `${km.toFixed(1)} km — within ${FREE_KM} km, delivery is free`;
  const extra = km - FREE_KM;
  return `${km.toFixed(1)} km − ${FREE_KM} km free = ${extra.toFixed(1)} km × ₹${perKm} = ₹${feeFor(shop, km)}`;
}
