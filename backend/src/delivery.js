// Delivery rules: customers within FREE_KM pay nothing; beyond that the shop's per-km rate is charged
// on the extra distance. Shops can offer pickup only, home delivery only, or both.
import { distanceKm } from './geo.js';

export const FREE_KM = 1;
export const MODES = ['pickup', 'delivery', 'both'];

export function options(shop) {
  const mode = MODES.includes(shop.deliveryMode) ? shop.deliveryMode : 'both';
  const maxKm = shop.deliveryRadiusKm ?? 0;
  return {
    pickup: mode !== 'delivery',
    delivery: mode !== 'pickup' && maxKm > 0,
    maxKm,
    perKm: shop.perKmRate || 0,
  };
}

// fee for a given distance (rounded to whole rupees)
export function feeFor(shop, km) {
  const { perKm } = options(shop);
  return km <= FREE_KM ? 0 : Math.round((km - FREE_KM) * perKm);
}

export function distanceTo(shop, location) {
  return location?.lat === undefined ? null : distanceKm(shop.location, location);
}

// Validates delivery fields from a request body. Returns { values } or { errors }
export function readDelivery(b) {
  const errors = {};
  const mode = b.deliveryMode;
  if (!MODES.includes(mode)) errors.deliveryMode = 'Choose pickup, home delivery or both';
  const out = { deliveryMode: mode };
  if (mode !== 'pickup') {
    const km = Number(b.deliveryRadiusKm);
    if (b.deliveryRadiusKm === '' || b.deliveryRadiusKm === undefined || !Number.isFinite(km) || km < FREE_KM || km > 100)
      errors.deliveryRadiusKm = `Enter how far you deliver (${FREE_KM} to 100 km)`;
    else out.deliveryRadiusKm = km;
    const rate = Number(b.perKmRate);
    if (b.perKmRate === '' || b.perKmRate === undefined || !Number.isFinite(rate) || rate < 0 || rate > 1000)
      errors.perKmRate = 'Enter the charge per km (0 to 1000 rupees)';
    else out.perKmRate = rate;
  } else out.deliveryRadiusKm = 0;
  return Object.keys(errors).length ? { errors } : { values: out };
}
