import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import { api, img, rupee } from '../lib/api.js';
import { useDialog } from '../context/DialogContext.jsx';

// All payments customers say they have made, in one list, oldest first.
export default function OwnerPayments() {
  const { confirm } = useDialog();
  const [orders, setOrders] = useState(null);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');

  const load = () => api('/orders/payments/pending').then((d) => setOrders(d.orders)).catch((e) => { setMsg(e.message); setOrders((o) => o || []); });
  useEffect(() => { load(); const t = setInterval(() => document.hidden || load(), 10000); return () => clearInterval(t); }, []);

  const decide = async (o, decision) => {
    const name = `${o.customerName}, ${rupee(o.total)}`;
    const ok = await confirm(decision === 'accept'
      ? { icon: '💰', title: `${rupee(o.total)} received?`, message: `${name}. UTR ${o.utr}. Accept only if you see it in your payment app.`, confirmText: 'Yes, received' }
      : { danger: true, title: 'Money not received?', message: `${name} will be told to pay and send the correct UTR.`, confirmText: 'Not received' });
    if (!ok) return;
    setBusy(o._id); setMsg('');
    try { await api(`/orders/${o._id}/proof/${decision}`, { method: 'POST', body: {} }); }
    catch (e) { setMsg(e.message); }
    await load();
    setBusy('');
  };

  const search = q.replace(/[₹,\s]/g, '');
  const shown = (orders || []).filter((o) => !search || o.utr.includes(search) || String(o.total) === search || o.customerName.toLowerCase().replace(/\s/g, '').includes(search.toLowerCase()));
  const sameAmount = (o) => orders.filter((x) => x.total === o.total).length > 1;

  return (
    <section className="mx-auto max-w-3xl px-4 py-8" aria-labelledby="pay-t">
      <Seo title="Check payments" noindex />
      <h1 id="pay-t" className="text-2xl font-bold">💰 Check payments</h1>
      <p className="text-sm text-ink-500">Open PhonePe / Google Pay history, then match each payment by amount and UTR.</p>
      <input type="search" className="input mt-4" placeholder="Search amount, UTR (last digits are enough) or name" aria-label="Search payments" value={q} onChange={(e) => setQ(e.target.value)} />
      {orders && orders.length > 0 && <p className="mt-2 text-sm font-semibold">{orders.length} waiting · {rupee(orders.reduce((s, o) => s + o.total, 0))}</p>}
      {msg && <p role="alert" className="alert alert-error mt-3">{msg}</p>}
      {!orders ? <p className="mt-6 text-ink-500">Loading…</p> : shown.length === 0 ? (
        <p className="mt-8 text-center text-ink-500">{orders.length ? 'No payment matches your search.' : '✅ Nothing to check.'}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {shown.map((o) => (
            <li key={o._id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-2xl font-extrabold">{rupee(o.total)}</p>
                <p className="text-right text-sm"><span className="font-semibold">{o.customerName}</span><br />
                  <span className="text-xs text-ink-500"><time dateTime={o.sentAt}>{new Date(o.sentAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</time></span></p>
              </div>
              <p className="mt-1 text-sm text-ink-700">UTR {o.utr.slice(0, -4)}<strong className="text-lg">{o.utr.slice(-4)}</strong></p>
              {o.cancelled && <p className="text-xs font-semibold text-red-600">⚠️ This order is cancelled. If the money came, return it to the customer.</p>}
              {sameAmount(o) && <p className="text-xs font-semibold text-yellow-700">⚠️ Another payment has the same amount. Match the UTR before accepting.</p>}
              {o.warning && <p className="text-xs font-semibold text-red-600">⚠️ {o.warning}</p>}
              <p className="mt-1 flex gap-4 text-xs font-semibold text-brand-600">
                <Link to={`/orders/${o._id}`}>Order #{o._id.slice(-6).toUpperCase()}</Link>
                {o.image && <a href={img(o.image)} target="_blank" rel="noopener noreferrer">View screenshot</a>}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" className="btn bg-green-600 py-3 hover:bg-green-700" disabled={busy === o._id} onClick={() => decide(o, 'accept')}>✅ Received</button>
                <button type="button" className="btn-outline py-3 text-red-600" disabled={busy === o._id} onClick={() => decide(o, 'reject')}>❌ Not received</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
