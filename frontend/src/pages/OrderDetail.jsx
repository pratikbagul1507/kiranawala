import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import ViewMap from '../components/ViewMap.jsx';
import OrderActions from '../components/OrderActions.jsx';
import CancelOrder from '../components/CancelOrder.jsx';
import PaymentBox from '../components/PaymentBox.jsx';
import PayNow from '../components/PayNow.jsx';
import OnlinePay from '../components/OnlinePay.jsx';
import { api, rupee, stepsFor, STATUS_LABEL, paymentText, whatsappLink, orderText } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export const StatusBadge = ({ status }) => (
  <span className={`chip ${status === 'delivered' || status === 'ready' ? 'bg-green-100 text-green-700' : status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-800'}`}>{STATUS_LABEL[status]}</span>
);

export default function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { state } = useLocation();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const owner = user.role === 'owner';

  const load = useCallback(() => api(`/orders/${id}`).then((d) => { setOrder(d.order); setError(''); }).catch((e) => setError(e.message)), [id]);
  useEffect(() => { setOrder(null); load(); const t = setInterval(() => document.hidden || load(), 10000); return () => clearInterval(t); }, [load]);

  if (error) return <p role="alert" className="p-10 text-center text-red-600">{error}</p>;
  if (!order) return <p className="p-10 text-center text-ink-500">Loading…</p>;
  const pickup = order.fulfilment === 'pickup';
  const steps = stepsFor(order.fulfilment);
  const idx = steps.findIndex(([k]) => k === order.status);
  const at = (s) => order.history.find((h) => h.status === s)?.at;
  const c = order.customer;
  const points = [{ ...order.shop.location, label: order.shop.name }, ...(!pickup && order.deliveryLocation?.lat ? [{ ...order.deliveryLocation, label: 'Delivery address' }] : [])];
  const dest = owner ? order.deliveryLocation : order.shop.location;

  return (
    <article className="mx-auto grid max-w-5xl gap-6 px-4 py-8 lg:grid-cols-5">
      <Seo title={`Order #${order._id.slice(-6).toUpperCase()}`} noindex />
      <div className="space-y-4 lg:col-span-3">
        <header>
          <Link to={owner ? '/owner' : '/orders'} className="text-sm text-brand-600">← Back</Link>
          <h1 className="mt-1 text-2xl font-bold">Order #{order._id.slice(-6).toUpperCase()}</h1>
          <p className="text-sm text-ink-500">{order.shop.name} · <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString('en-IN')}</time></p>
          <p className="mt-2"><span className="chip bg-brand-100 text-brand-700">{pickup ? '🚶 Self pickup' : '🛵 Home delivery'}</span></p>
        </header>

        {state?.placed && !owner && <p role="status" className="alert alert-success">✅ Order placed! {order.shop.name} has been notified.</p>}
        {!owner && order.status === 'ready' && <p role="status" className="alert alert-success">🎉 Your order is ready. Please come and collect it.</p>}

        {order.status === 'cancelled' && (
          <p role="status" className="alert alert-error">
            <strong>Cancelled by {order.cancelledBy === 'customer' ? (owner ? 'the customer' : 'you') : (owner ? 'you' : 'the shop')}.</strong>
            {order.cancelReason && <> Reason: {order.cancelReason}</>}
          </p>
        )}
        {!owner && ['phonepe', 'gpay'].includes(order.paymentMethod) && order.paymentStatus !== 'paid' && order.status !== 'cancelled' && <PayNow order={order} onDone={load} />}
        {!owner && order.paymentMethod === 'online' && order.paymentStatus !== 'paid' && order.status !== 'cancelled' && <OnlinePay order={order} onDone={load} />}
        {!owner && ['placed', 'accepted', 'packed', 'ready'].includes(order.status) && <CancelOrder orderId={order._id} onDone={load} />}

        {owner && c && (
          <section className="card p-5" aria-labelledby="cust-t">
            <h2 id="cust-t" className="font-bold">👤 Customer details</h2>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[130px_1fr]">
              <dt className="text-ink-500">Name</dt><dd className="font-semibold">{c.firstName} {c.lastName}</dd>
              <dt className="text-ink-500">Mobile</dt><dd><a className="font-semibold text-brand-600" href={`tel:${c.mobile}`}>{c.mobile}</a></dd>
              <dt className="text-ink-500">Email</dt><dd>{c.email}</dd>
              <dt className="text-ink-500">Payment</dt><dd className="font-semibold">{paymentText(order)}</dd>
              <dt className="text-ink-500">{pickup ? 'Collection' : 'Address'}</dt><dd>{pickup ? 'Customer will collect from shop' : order.deliveryAddress}</dd>
            </dl>
          </section>
        )}

        <section className="card p-5" aria-labelledby="items-t">
          <h2 id="items-t" className="font-bold">Product list</h2>
          <ul className="mt-3 divide-y divide-ink-100 text-sm">
            {order.items.map((i) => <li key={i._id} className="flex justify-between py-2"><span>{i.name} <span className="text-ink-500">({i.unit}) × {i.qty}</span></span><span>{rupee(i.price * i.qty)}</span></li>)}
            {order.fulfilment === 'delivery' && <li className="flex justify-between py-2"><span>Delivery charge{order.distanceKm !== undefined && <span className="text-ink-500"> ({order.distanceKm} km)</span>}</span><span>{order.deliveryFee ? rupee(order.deliveryFee) : 'Free'}</span></li>}
            <li className="flex justify-between py-2 text-base font-bold"><span>Total</span><span>{rupee(order.total)}</span></li>
          </ul>
        </section>

        {owner
          ? <section className="card p-5" aria-labelledby="act-t"><h2 id="act-t" className="font-bold">Update order</h2><OrderActions order={order} onDone={load} /></section>
          : order.shop.mobile && <a className="btn-outline w-full" target="_blank" rel="noopener noreferrer" href={whatsappLink(order.shop.mobile, orderText(order, `${user.firstName} ${user.lastName}, ${user.mobile}`))}>💬 Send this list to the shop on WhatsApp</a>}
      </div>

      <aside className="space-y-4 lg:col-span-2">
        <section className="card p-5" aria-labelledby="track-t">
          <h2 id="track-t" className="font-bold">Order tracking</h2>
          {order.status === 'cancelled' ? <p className="mt-3 text-red-600">This order was cancelled.</p> : (
            <ol className="mt-4 space-y-4">
              {steps.map(([k, l], i) => (
                <li key={k} className="flex items-start gap-3">
                  <span className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${i <= idx ? 'bg-green-500 text-white' : 'bg-ink-100 text-ink-500'}`}>{i <= idx ? '✓' : i + 1}</span>
                  <div><p className={i <= idx ? 'font-semibold' : 'text-ink-500'}>{l}</p>
                    {at(k) && <time dateTime={at(k)} className="text-xs text-ink-500">{new Date(at(k)).toLocaleString('en-IN')}</time>}</div>
                </li>
              ))}
            </ol>
          )}
        </section>
        {!owner && (
          <section className="card p-5 text-sm" aria-labelledby="pay-t">
            <h2 id="pay-t" className="font-bold">Payment</h2>
            <p className="mt-2">{paymentText(order)}</p>
            <PaymentBox order={order} onDone={load} />
          </section>
        )}
        <section className="card p-5 text-sm" aria-labelledby="addr-t">
          <h2 id="addr-t" className="font-bold">{pickup ? 'Pickup point' : 'Delivery'}</h2>
          <address className="mt-2 not-italic text-ink-700">{pickup ? order.shop.address : order.deliveryAddress}</address>
          <div className="mt-3"><ViewMap points={points} height={200} /></div>
          {dest?.lat && !(owner && pickup) && <a className="btn-outline mt-3 w-full" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}`}>🧭 Get directions</a>}
        </section>
      </aside>
    </article>
  );
}
