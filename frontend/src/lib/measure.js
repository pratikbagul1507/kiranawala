// "1 kg" -> {type:'g', base:1000}, "500 ml" -> {type:'ml', base:500}, "1 pc" -> null
export function parseUnit(unit = '') {
  const m = String(unit).trim().match(/^([\d.]+)\s*(kg|kilo|gm|gram|grams|g|ltr|litre|liter|l|ml)\.?$/i);
  if (!m || !(+m[1] > 0)) return null;
  const u = m[2].toLowerCase();
  const type = u === 'ml' || u.startsWith('l') ? 'ml' : 'g';
  const big = u === 'kg' || u === 'kilo' || u.startsWith('l');
  return { type, base: +m[1] * (big ? 1000 : 1) };
}
export const MIN = { g: 50, ml: 250 };
export const STEP = { g: 50, ml: 250 };
export const MAX = 50000;
export const CHIPS = { g: [100, 250, 500, 1000], ml: [250, 500, 1000, 2000] };
export const formatAmount = (n, type) =>
  n >= 1000 ? `${+(n / 1000).toFixed(3)} ${type === 'g' ? 'kg' : 'L'}` : `${n} ${type}`;
export const money = (n) => Math.round(n * 100) / 100;

// null for packet goods
export const measureOf = (p) => (p.loose !== false ? parseUnit(p.unit) : null);
export const lineTotal = (i) => (i.measure ? money((i.price * i.amount) / i.base) : i.price * i.qty);
