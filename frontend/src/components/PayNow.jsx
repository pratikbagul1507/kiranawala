import { useState } from 'react';
import { api } from '../lib/api.js';
import UpiPay, { APP_NAME } from './UpiPay.jsx';

// Customer's side of an online order that is not yet marked paid: open the app, then tell the shop the transaction ID.
export default function PayNow({ order, onDone }) {
  const [ref, setRef] = useState(order.paymentRef || '');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const code = `#${order._id.slice(-6).toUpperCase()}`;

  const save = async (e) => {
    e.preventDefault();
    if (ref.trim().length < 6) return setMsg('Enter the transaction ID (UTR) shown in the payment app');
    setBusy(true); setMsg('');
    try { await api(`/orders/${order._id}/ref`, { method: 'PATCH', body: { paymentRef: ref.trim() } }); await onDone(); setMsg('Sent to the shop ✓ They will confirm the money.'); }
    catch (err) { setMsg(err.message); }
    setBusy(false);
  };

  return (
    <section className="card p-5" aria-labelledby="paynow-t">
      <h2 id="paynow-t" className="font-bold">💳 Pay with {APP_NAME[order.paymentMethod]}</h2>
      <div className="mt-3"><UpiPay shop={order.shop} method={order.paymentMethod} amount={order.total} note={`KiranaWala order ${code}`} /></div>
      <form onSubmit={save} noValidate className="mt-4 border-t border-ink-100 pt-4">
        <label className="block text-sm font-medium">After paying, enter the transaction ID (UTR)
          <input className="input mt-1" maxLength={40} value={ref} onChange={(e) => { setRef(e.target.value); setMsg(''); }} />
        </label>
        <button className="btn-outline mt-2 w-full" disabled={busy}>{busy ? 'Sending…' : 'I have paid — send to shop'}</button>
        {msg && <p role="status" className="mt-2 text-xs text-ink-700">{msg}</p>}
      </form>
    </section>
  );
}
