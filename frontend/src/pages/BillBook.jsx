import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import PaymentBox from '../components/PaymentBox.jsx';
import { Empty } from '../components/Skeleton.jsx';
import { api, rupee, STATUS_LABEL } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { money } from '../lib/measure.js';

// paid = fully paid · partial = part received · due = goods given, nothing received · open = not completed
const kind = (o) => (o.status === 'cancelled' ? 'cancelled' : o.status !== 'delivered' ? 'open' : o.paymentStatus === 'paid' ? 'paid' : o.paymentStatus === 'partial' ? 'partial' : 'due');
const BADGE = {
  paid: ['Paid', 'bg-green-100 text-green-700'], partial: ['Half paid', 'bg-orange-100 text-orange-700'], due: ['Not paid', 'bg-red-100 text-red-700'],
  open: ['In progress', 'bg-yellow-100 text-yellow-800'], cancelled: ['Cancelled', 'bg-ink-100 text-ink-500'],
};
const sums = (list) => list.reduce((t, o) => {
  if (o.status === 'cancelled') return t;
  const got = o.amountPaid || 0;
  t.total = money(t.total + o.total);
  t.paid = money(t.paid + got);
  if (o.status === 'delivered') t.due = money(t.due + o.total - got);
  else t.open = money(t.open + o.total - got);
  return t;
}, { total: 0, paid: 0, due: 0, open: 0 });
const day = (d) => new Date(d).toLocaleDateString('en-CA'); // yyyy-mm-dd, local time

const Totals = ({ list }) => {
  const t = sums(list);
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[['Total bill', t.total, 'text-ink-900'], ['Received', t.paid, 'text-green-700'], ['Pending', t.due, 'text-red-600'], ['In progress', t.open, 'text-yellow-700']].map(([l, v, c]) => (
        <div key={l} className="rounded-xl bg-ink-50 p-3"><dt className="text-xs text-ink-500">{l}</dt><dd className={`text-lg font-extrabold ${c}`}>{rupee(v)}</dd></div>
      ))}
    </dl>
  );
};

export default function BillBook() {
  const { user } = useAuth();
  const owner = user.role === 'owner';
  const [orders, setOrders] = useState(null);
  const [f, setF] = useState({ q: '', from: '', to: '', status: '' });
  const [shown, setShown] = useState(20);
  const load = () => api('/orders').then((d) => setOrders(d.orders)).catch(() => setOrders((o) => o || []));
  useEffect(() => { load(); const t = setInterval(() => document.hidden || load(), 20000); return () => clearInterval(t); }, []);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setShown(20); };

  const party = (o) => (owner ? o.customer : o.shop) || {};
  const nameOf = (p) => (owner ? `${p.firstName || ''} ${p.lastName || ''}`.trim() : p.name) || 'Unknown';
  const words = f.q.trim().toLowerCase();
  const found = (orders || []).filter((o) => {
    const p = party(o);
    const text = [nameOf(p), p.mobile, p.email, o._id.slice(-6), ...o.items.map((i) => i.name)].join(' ').toLowerCase();
    const d = day(o.createdAt);
    return (!words || text.includes(words)) && (!f.from || d >= f.from) && (!f.to || d <= f.to) && (!f.status || kind(o) === f.status);
  });

  const groups = {};
  found.forEach((o) => {
    const p = party(o);
    const id = p.mobile || p._id || 'unknown';
    (groups[id] ||= { id, info: p, address: owner ? o.deliveryAddress : p.address, list: [] }).list.push(o);
    if (owner && !groups[id].address) groups[id].address = o.deliveryAddress;
  });
  const list = Object.values(groups).sort((a, b) => sums(b.list).due - sums(a.list).due);
  const filtering = f.q || f.from || f.to || f.status;

  return (
    <section className="mx-auto max-w-4xl px-4 py-8" aria-labelledby="bb-t">
      <Seo title="Bill book" noindex />
      <h1 id="bb-t" className="text-2xl font-bold">📒 Bill book</h1>
      <p className="text-sm text-ink-500">{owner ? 'Every customer, every bill — what they bought and what is paid or pending.' : 'Everything you have bought, shop by shop (view only).'}</p>

      <form className="card mt-5 grid gap-3 p-4 sm:grid-cols-2" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="text-xs font-semibold sm:col-span-2">Search
          <input type="search" className="input mt-1" placeholder={owner ? 'Customer name, mobile, email, product or bill number' : 'Shop name, mobile, email, product or bill number'} value={f.q} onChange={set('q')} />
        </label>
        <label className="text-xs font-semibold">From date<input type="date" className="input mt-1" value={f.from} max={f.to || undefined} onChange={set('from')} /></label>
        <label className="text-xs font-semibold">To date<input type="date" className="input mt-1" value={f.to} min={f.from || undefined} onChange={set('to')} /></label>
        <label className="text-xs font-semibold">Payment status
          <select className="input mt-1" value={f.status} onChange={set('status')}>
            <option value="">All</option>{Object.entries(BADGE).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <button type="button" className="btn-outline self-end" disabled={!filtering} onClick={() => setF({ q: '', from: '', to: '', status: '' })}>Clear filters</button>
      </form>

      {!orders ? <p className="mt-6 text-ink-500">Loading…</p> : orders.length === 0 ? <Empty icon="📒" title="No bills yet">Bills appear after an order is placed.</Empty>
        : found.length === 0 ? <Empty title="No bills match">Change the search or dates.</Empty> : (
          <>
            <p className="mt-5 text-sm text-ink-500">{found.length} bill(s) · {list.length} {owner ? 'customer(s)' : 'shop(s)'}</p>
            <div className="card mt-2 p-4"><Totals list={found} /></div>
            {list.slice(0, shown).map((g) => (
              <article key={g.id} className="card mt-4 p-4">
                <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-bold">{owner ? '👤' : '🏪'} {nameOf(g.info)}</h2>
                    <p className="text-sm text-ink-500">
                      {g.info.mobile && <a className="text-brand-600" href={`tel:${g.info.mobile}`}>📞 {g.info.mobile}</a>}
                      {g.info.email && <> · ✉️ <a href={`mailto:${g.info.email}`}>{g.info.email}</a></>}
                    </p>
                    {g.address && <address className="text-xs not-italic text-ink-500">{g.address}</address>}
                  </div>
                  {sums(g.list).due > 0 && <span className="chip bg-red-100 text-red-700">Pending {rupee(sums(g.list).due)}</span>}
                </header>
                <Totals list={g.list} />
                <details className="mt-3" open={!!filtering}>
                  <summary className="cursor-pointer text-sm font-semibold text-brand-600">Show {g.list.length} bill(s)</summary>
                  <ul className="mt-2 divide-y divide-ink-100">
                    {g.list.map((o) => (
                      <li key={o._id} className="py-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Link to={`/orders/${o._id}`} className="font-semibold hover:text-brand-600">#{o._id.slice(-6).toUpperCase()}</Link>
                          <time dateTime={o.createdAt} className="text-xs text-ink-500">{new Date(o.createdAt).toLocaleString('en-IN')}</time>
                          <span className={`chip ${BADGE[kind(o)][1]}`}>{BADGE[kind(o)][0]}</span>
                          <strong>{rupee(o.total)}</strong>
                        </div>
                        <table className="mt-2 w-full text-xs">
                          <thead className="text-left text-ink-500"><tr><th className="font-medium">Product</th><th className="font-medium">Quantity</th><th className="text-right font-medium">Amount</th></tr></thead>
                          <tbody>{o.items.map((i, n) => <tr key={n}><td>{i.name}</td><td>{i.unit} × {i.qty}</td><td className="text-right">{rupee(money(i.price * i.qty))}</td></tr>)}</tbody>
                        </table>
                        {o.status !== 'delivered' && <p className="mt-1 text-xs text-ink-500">{STATUS_LABEL[o.status]}{o.cancelReason && `: ${o.cancelReason}`}</p>}
                        <PaymentBox order={o} owner={owner} onDone={load} />
                      </li>
                    ))}
                  </ul>
                </details>
              </article>
            ))}
            {list.length > shown && <button type="button" className="btn-outline mt-4 w-full" onClick={() => setShown(shown + 20)}>Show more</button>}
          </>
        )}
    </section>
  );
}
