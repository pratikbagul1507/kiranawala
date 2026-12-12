import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import DeliveryFields from './DeliveryFields.jsx';

export default function DeliverySettings() {
  const { user, refresh } = useAuth();
  const s = user.shop || {};
  const [v, setV] = useState({
    deliveryMode: s.deliveryMode || 'both',
    deliveryRadiusKm: String(s.deliveryRadiusKm || 3),
    perKmRate: String(s.perKmRate ?? 0),
  });
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [open, setOpen] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    try {
      await api('/products/shop/delivery', { method: 'PATCH', body: v });
      await refresh(); setErrors({}); setMsg('Saved ✓ Customers can see this now.');
    } catch (err) { setErrors(err.errors || {}); setMsg(err.message); }
  };
  return (
    <div className="card mt-5 p-4">
      <button type="button" className="flex w-full items-center justify-between text-left font-semibold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>🛵 Delivery settings</span><span className="text-sm text-brand-600">{open ? 'Hide' : 'Change'}</span>
      </button>
      {open && (
        <form onSubmit={save} className="mt-4 space-y-3">
          <DeliveryFields value={v} onChange={(x) => { setV(x); setMsg(''); }} errors={errors} location={s.location} />
          <div className="flex items-center gap-3">
            <button className="btn">Save</button>
            <p className="text-sm text-ink-500" role="status">{msg}</p>
          </div>
        </form>
      )}
    </div>
  );
}
