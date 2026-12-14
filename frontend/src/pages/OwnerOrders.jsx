import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import OrderActions from '../components/OrderActions.jsx';
import DeliverySettings from '../components/DeliverySettings.jsx';
import ProofCheck from '../components/ProofCheck.jsx';
import { api, rupee, paymentText } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusBadge } from './OrderDetail.jsx';

export default function OwnerOrders() {
  const { user, refresh } = useAuth();
  const [orders, setOrders] = useState(null);
  const load = () => api('/orders').then((d) => setOrders(d.orders)).catch(() => setOrders((o) => o || []));
  useEffect(() => { load(); const t = setInterval(() => document.hidden || load(), 10000); return () => clearInterval(t); }, []);
  const toggle = async () => { await api('/products/shop/open', { method: 'PATCH', body: { isOpen: !user.shop.isOpen } }); refresh(); };

  return (
    <section className="mx-auto max-w-4xl px-4 py-8" aria-labelledby="oo-t">
      <Seo title="Shop dashboard" noindex />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 id="oo-t" className="text-2xl font-bold">{user.shop?.name}</h1><p className="text-sm text-ink-500">Incoming orders</p></div>
        <div className="flex gap-2">
          <button onClick={toggle} className="btn-outline">{user.shop?.isOpen ? '🟢 Shop open — click to close' : '⚪ Shop closed — click to open'}</button>
          <Link to="/owner/products/new" className="btn">+ Add product</Link>
        </div>
      </header>
      <DeliverySettings />
      {!orders ? <p className="mt-6 text-ink-500">Loading…</p> : orders.length === 0 ? <p className="mt-8 text-ink-500">No orders yet.</p> : (
        <ul className="mt-6 space-y-3">
          {orders.map((o) => (
            <li key={o._id}><article className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold"><Link to={`/orders/${o._id}`} className="hover:text-brand-600">#{o._id.slice(-6).toUpperCase()} · {o.customer?.firstName} {o.customer?.lastName}</Link></h2>
                  <p className="text-sm">📞 <a className="text-brand-600" href={`tel:${o.customer?.mobile}`}>{o.customer?.mobile}</a> · {o.fulfilment === 'pickup' ? '🚶 Self pickup' : '🛵 Home delivery'}</p>
                  <p className="mt-1 text-sm text-ink-700">{o.items.map((i) => `${i.name} (${i.unit}) ×${i.qty}`).join(', ')}</p>
                  {o.fulfilment !== 'pickup' && <p className="mt-1 text-xs text-ink-500">{o.deliveryAddress}{o.distanceKm !== undefined && ` · 📍 ${o.distanceKm} km away · delivery ${o.deliveryFee ? rupee(o.deliveryFee) : 'free'}`}</p>}
                  <p className="mt-1 text-xs font-semibold">{paymentText(o)}</p>
                  {o.cancelReason && <p className="mt-1 text-xs text-red-600">Cancelled by {o.cancelledBy}: {o.cancelReason}</p>}
                </div>
                <div className="text-right"><p className="font-bold">{rupee(o.total)}</p><StatusBadge status={o.status} />
                  {o.status !== 'cancelled' && <p className="mt-1"><span className={`chip ${o.paymentStatus === 'paid' ? 'bg-green-100 text-green-700' : o.paymentProof?.status === 'submitted' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-700'}`}>{o.paymentStatus === 'paid' ? 'Paid ✓' : o.paymentProof?.status === 'submitted' ? 'Check payment' : 'Payment pending'}</span></p>}
                  <p className="mt-2"><Link to={`/orders/${o._id}`} className="text-xs font-semibold text-brand-600">View details →</Link></p></div>
              </div>
              <ProofCheck order={o} onDone={load} />
              <OrderActions order={o} onDone={load} />
            </article></li>
          ))}
        </ul>
      )}
    </section>
  );
}
