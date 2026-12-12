import DeliveryMap from './DeliveryMap.jsx';
import { FREE_KM, feeFor } from '../lib/delivery.js';

const MODES = [
  ['pickup', '🚶 Pickup only', 'Customers collect from your shop.'],
  ['delivery', '🛵 Home delivery only', 'You deliver to the customer’s home.'],
  ['both', '🚶🛵 Both', 'Customer chooses pickup or delivery.'],
];

// value = { deliveryMode, deliveryRadiusKm, perKmRate } (strings are fine); location = shop pin on the map
export default function DeliveryFields({ value, onChange, errors = {}, location }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  const delivers = value.deliveryMode !== 'pickup';
  const rate = Number(value.perKmRate) || 0;
  const sample = [2, 3, 5].map((km) => [km, feeFor({ deliveryMode: 'both', perKmRate: rate }, km)]);
  return (
    <fieldset className="space-y-4 rounded-xl border border-ink-100 p-4">
      <legend className="px-1 text-sm font-semibold">Delivery</legend>
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Delivery type">
        {MODES.map(([k, l, d]) => (
          <label key={k} className={`cursor-pointer rounded-xl border p-3 text-sm ${value.deliveryMode === k ? 'border-brand-500 bg-brand-50' : 'border-ink-100'}`}>
            <input type="radio" name="deliveryMode" className="mr-2" checked={value.deliveryMode === k} onChange={() => set('deliveryMode', k)} />
            <strong>{l}</strong><span className="block text-xs text-ink-500">{d}</span>
          </label>
        ))}
      </div>
      {errors.deliveryMode && <p className="err" role="alert">{errors.deliveryMode}</p>}

      {delivers && (
        <>
          <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">✅ Delivery within <strong>{FREE_KM} km is always free</strong>. Beyond that, customers pay your rate for every extra km.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Charge per km after {FREE_KM} km (₹)
              <input type="number" min="0" max="1000" step="1" inputMode="numeric" className={`input mt-1 ${errors.perKmRate ? 'input-error' : ''}`} value={value.perKmRate} onChange={(e) => set('perKmRate', e.target.value)} placeholder="e.g. 10" />
              {errors.perKmRate && <span className="err" role="alert">{errors.perKmRate}</span>}
            </label>
            <label className="text-sm font-medium">Deliver up to (km)
              <input type="number" min={FREE_KM} max="100" step="0.5" inputMode="decimal" className={`input mt-1 ${errors.deliveryRadiusKm ? 'input-error' : ''}`} value={value.deliveryRadiusKm} onChange={(e) => set('deliveryRadiusKm', e.target.value)} placeholder="e.g. 5" />
              {errors.deliveryRadiusKm && <span className="err" role="alert">{errors.deliveryRadiusKm}</span>}
            </label>
          </div>
          {rate > 0 && <p className="text-xs text-ink-500">Example: {sample.map(([km, f]) => `${km} km → ₹${f}`).join(' · ')}</p>}
        </>
      )}

      {location
        ? delivers && (
          <div>
            <DeliveryMap shop={location} maxKm={value.deliveryRadiusKm} height={240} />
            <p className="mt-1 text-xs text-ink-500"><span className="font-semibold text-green-700">Green</span> = free zone ({FREE_KM} km) · <span className="font-semibold text-blue-700">Blue</span> = how far you deliver</p>
          </div>
        )
        : delivers && <p className="text-xs text-ink-500">Pin your shop on the map above to see your delivery area here.</p>}
    </fieldset>
  );
}
