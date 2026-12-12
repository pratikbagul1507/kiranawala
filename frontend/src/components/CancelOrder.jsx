import { useState } from 'react';
import { api } from '../lib/api.js';

const REASONS = ['Ordered by mistake', 'Want to change items', 'Taking too long', 'Found it elsewhere'];

export default function CancelOrder({ orderId, onDone }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 3) return setError('Please write the reason for cancelling');
    setBusy(true);
    try { await api(`/orders/${orderId}/cancel`, { method: 'PATCH', body: { reason } }); await onDone(); }
    catch (err) { setError(err.message); }
    setBusy(false);
  };

  if (!open) return <button type="button" className="btn-outline w-full text-red-600" onClick={() => setOpen(true)}>✕ Cancel order</button>;
  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <h2 className="font-bold">Why are you cancelling?</h2>
      <div className="flex flex-wrap gap-2">
        {REASONS.map((r) => <button key={r} type="button" onClick={() => { setReason(r); setError(''); }} className={`chip border ${reason === r ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-ink-100'}`}>{r}</button>)}
      </div>
      <textarea className={`input ${error ? 'input-error' : ''}`} rows={2} maxLength={300} placeholder="Write your reason (required)" aria-label="Cancellation reason" value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} />
      {error && <p className="err" role="alert">{error}</p>}
      <div className="flex gap-2">
        <button className="btn bg-red-600 hover:bg-red-700" disabled={busy}>Confirm cancel</button>
        <button type="button" className="btn-outline" onClick={() => setOpen(false)}>Keep order</button>
      </div>
    </form>
  );
}
