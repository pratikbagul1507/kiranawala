import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import RazorpayFields from './RazorpayFields.jsx';

export default function PaymentSettings() {
  const { user, refresh } = useAuth();
  const current = user.shop?.rzpKeyId || '';
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ rzpKeyId: current, rzpSecret: '' });
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (body) => {
    setBusy(true); setMsg(''); setErrors({});
    try {
      await api('/products/shop/payment', { method: 'PATCH', body });
      await refresh();
      setV({ rzpKeyId: body.rzpKeyId, rzpSecret: '' });
      setMsg(body.rzpKeyId ? 'Saved ✓ Customers can now pay by card and UPI.' : 'Online card payment switched off.');
    } catch (e) { setErrors(e.errors || {}); setMsg(e.message); }
    setBusy(false);
  };

  return (
    <div className="card mt-3 p-4">
      <button type="button" className="flex w-full items-center justify-between text-left font-semibold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>💳 Online payment {current && <span className="chip ml-1 bg-green-100 text-green-700">On</span>}</span><span className="text-sm text-brand-600">{open ? 'Hide' : 'Set up'}</span>
      </button>
      {open && (
        <form className="mt-4 space-y-3" noValidate onSubmit={(e) => { e.preventDefault(); if (!v.rzpKeyId.trim() || !v.rzpSecret.trim()) return setMsg('Enter both the Key ID and the Key Secret'); save(v); }}>
          <RazorpayFields value={v} onChange={(x) => { setV(x); setMsg(''); }} errors={errors} />
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn" disabled={busy}>{busy ? 'Checking…' : 'Save'}</button>
            {current && <button type="button" className="btn-outline text-red-600" disabled={busy} onClick={() => save({ rzpKeyId: '', rzpSecret: '' })}>Switch off</button>}
            <p className="text-sm text-ink-500" role="status">{msg}</p>
          </div>
        </form>
      )}
    </div>
  );
}
