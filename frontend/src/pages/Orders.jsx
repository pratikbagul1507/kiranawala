import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import { api, rupee } from '../lib/api.js';
import { StatusBadge } from './OrderDetail.jsx';

export default function Orders() {
  const [orders, setOrders] = useState(null);
  useEffect(() => { api('/orders').then((d) => setOrders(d.orders)).catch(() => setOrders([])); }, []);
  return (
    <section className="mx-auto max-w-3xl px-4 py-8" aria-labelledby="o-t">
      <Seo title="My orders" noindex />
      <h1 id="o-t" className="text-2xl font-bold">My orders</h1>
      {!orders ? <p className="mt-6 text-ink-500">Loading…</p> : orders.length === 0 ? (
        <p className="mt-6 text-ink-500">No orders yet. <Link to="/shops" className="font-semibold text-brand-600">Browse shops</Link></p>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.map((o) => (
            <li key={o._id}><Link to={`/orders/${o._id}`} className="card block p-4 hover:shadow-md">
              <article className="flex flex-wrap items-center justify-between gap-2">
                <div><h2 className="font-semibold">{o.shop.name}</h2>
                  <p className="text-xs text-ink-500"><time dateTime={o.createdAt}>{new Date(o.createdAt).toLocaleString('en-IN')}</time> · {o.items.length} item(s) · {o.fulfilment === 'pickup' ? 'Self pickup' : 'Home delivery'}</p></div>
                <div className="text-right"><p className="font-bold">{rupee(o.total)}</p><StatusBadge status={o.status} />{o.paymentStatus === 'paid' ? <span className="chip ml-1 bg-green-100 text-green-700">Paid</span> : o.paymentProof?.status === 'submitted' ? <span className="chip ml-1 bg-yellow-100 text-yellow-800">Payment checking</span> : o.paymentProof?.status === 'rejected' && <span className="chip ml-1 bg-red-100 text-red-700">Payment rejected</span>}</div>
              </article></Link></li>
          ))}
        </ul>
      )}
    </section>
  );
}
