import { useState } from 'react';
import { api, rupee } from '../lib/api.js';
import { money } from '../lib/measure.js';
import { useDialog } from '../context/DialogContext.jsx';

// Money status of one bill. Customer: read only. Owner: can record money until the bill is fully paid.
export default function PaymentBox({ order, owner, onDone }) {
  const { confirm } = useDialog();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  if (order.status !== 'delivered') return null;

  const paid = order.amountPaid || 0;
  const left = money(order.total - paid);
  const done = order.paymentStatus === 'paid';
  const entries = order.payments || [];

  const run = async (path, options) => {
    setBusy(true); setMsg('');
    try { await api(`/orders/${order._id}${path}`, options); setAmount(''); setNote(''); await onDone(); }
    catch (e) { setMsg(e.message); }
    setBusy(false);
  };
  const full = async () => (await confirm({ icon: '💰', title: `Received the full ${rupee(left)}?`, message: 'The bill will be locked and cannot be changed.', confirmText: 'Yes, received' })) && run('/paid', { method: 'PATCH' });
  const part = async (e) => {
    e.preventDefault();
    const n = Number(amount);
    if (!(n > 0)) return setMsg('Enter the amount received');
    if (n > left) return setMsg(`Only ${rupee(left)} is pending`);
    if (n === left && !(await confirm({ icon: '🔒', title: 'Complete this bill?', message: 'It cannot be changed afterwards.', confirmText: 'Complete' }))) return;
    run('/payments', { method: 'POST', body: { amount: n, note } });
  };

  return (
    <div className="mt-3 rounded-xl border border-ink-100 p-3 text-sm">
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div><dt className="text-xs text-ink-500">Bill</dt><dd className="font-bold">{rupee(order.total)}</dd></div>
        <div><dt className="text-xs text-ink-500">Received</dt><dd className="font-bold text-green-700">{rupee(paid)}</dd></div>
        <div><dt className="text-xs text-ink-500">Pending</dt><dd className="font-bold text-red-600">{rupee(left)}</dd></div>
      </dl>
      {entries.length > 0 && (
        <ul className="mt-2 divide-y divide-ink-100 border-t border-ink-100 text-xs">
          {entries.map((p, i) => <li key={i} className="flex justify-between gap-2 py-1.5"><time dateTime={p.at}>{new Date(p.at).toLocaleString('en-IN')}</time><span className="text-ink-500">{p.note}</span><strong>+ {rupee(p.amount)}</strong></li>)}
        </ul>
      )}
      {done && <p className="mt-2 text-center text-xs font-semibold text-green-700">🔒 Fully paid — this record cannot be changed</p>}

      {owner && !done && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="btn bg-green-600 hover:bg-green-700" disabled={busy} onClick={full}>✅ Money paid</button>
            <button type="button" className="btn-outline" aria-expanded={open} onClick={() => setOpen(!open)}>📒 Cash book</button>
          </div>
          {open && (
            <form onSubmit={part} className="mt-3 space-y-2 rounded-lg bg-ink-50 p-3">
              <label className="block text-xs font-semibold">Money received now (₹)
                <input type="number" min="0.01" step="0.01" max={left} className="input mt-1" value={amount} onChange={(e) => { setAmount(e.target.value); setMsg(''); }} />
              </label>
              {Number(amount) > 0 && Number(amount) <= left && <p className="text-xs">Pending after this: <strong>{rupee(money(left - Number(amount)))}</strong></p>}
              <input className="input" maxLength={100} placeholder="Note (optional) e.g. cash given by his son" aria-label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <button className="btn" disabled={busy}>Save entry</button>
                {entries.length > 0 && <button type="button" className="btn-outline text-red-600" disabled={busy} onClick={async () => (await confirm({ danger: true, title: 'Remove the last entry?', confirmText: 'Remove' })) && run('/payments/last', { method: 'DELETE' })}>Remove last entry</button>}
              </div>
            </form>
          )}
        </>
      )}
      {msg && <p className="err" role="alert">{msg}</p>}
    </div>
  );
}
