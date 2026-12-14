import { useEffect, useState } from 'react';
import { APP_NAME, useUpiPayee } from '../components/UpiPay.jsx';
import { appLink, isBusiness, isPhone } from '../lib/upi.js';
import { Link, useNavigate } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import AmountPicker from '../components/AmountPicker.jsx';
import { lineTotal } from '../lib/measure.js';
import LocalName from '../components/LocalName.jsx';
import DeliveryMap from '../components/DeliveryMap.jsx';
import { deliveryOptions, feeFor, kmBetween, feeBreakdown } from '../lib/delivery.js';
import { api, img, rupee, CATEGORY_EMOJI } from '../lib/api.js';

export default function Cart() {
  const { cart, list, total, setQty, clear } = useCart();
  const { user } = useAuth();
  const nav = useNavigate();
  const [fulfilment, setFulfilment] = useState('');
  const [method, setMethod] = useState('');
  const [address, setAddress] = useState(user.address || '');
  const [shop, setShop] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const { payee, file: qrFile } = useUpiPayee(shop, method); // read the QR now, so paying starts instantly
  const slug = cart.shop?.slug;
  useEffect(() => { if (slug) api(`/shops/${slug}`).then((d) => setShop(d.shop)).catch(() => {}); }, [slug]);

  if (!list.length) return (
    <section className="mx-auto max-w-xl px-4 py-16 text-center">
      <Seo title="Your cart" noindex />
      <p className="text-5xl" aria-hidden="true">🛒</p>
      <h1 className="mt-3 text-xl font-bold">Your cart is empty</h1>
      <Link to="/shops" className="btn mt-5">Browse shops</Link>
    </section>
  );

  const opt = deliveryOptions(shop);
  const away = kmBetween(shop, user.location);
  const canDeliver = opt.delivery && away !== null && away <= opt.maxKm;
  const fee = fulfilment === 'delivery' && away !== null ? feeFor(shop, away) : 0;
  const grand = total + fee;
  const clearError = (k) => setErrors((x) => ({ ...x, [k]: undefined, form: undefined }));

  const place = async () => {
    const e = {};
    if (!fulfilment) e.fulfilment = 'Choose home delivery or self pickup';
    if (!method) e.paymentMethod = 'Select a payment method';
    if (fulfilment === 'delivery' && !address.trim()) e.deliveryAddress = 'Delivery address is required';
    const missing = Object.values(e);
    setErrors(missing.length ? { ...e, form: missing.join('. ') } : {});
    if (missing.length) { // the choice may be off-screen: bring it into view
      document.getElementById(e.fulfilment || e.deliveryAddress ? 'step-how' : 'step-pay')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setBusy(true);
    try {
      const { order } = await api('/orders', { method: 'POST', body: {
        shopId: cart.shop._id, fulfilment, paymentMethod: method, deliveryAddress: address,
        items: list.map((i) => ({ productId: i._id, qty: i.qty, amount: i.amount })),
      } });
      clear(); nav(`/orders/${order._id}`, { replace: true, state: { placed: true, payNow: method === 'online' } });
      // online payment on a phone: go straight into PhonePe / Google Pay (the order page has the button too)
      if (method !== 'cod' && isBusiness(payee) && isPhone()) window.location.href = appLink(method, payee, order.total, `KiranaWala order #${order._id.slice(-6).toUpperCase()}`);
    } catch (err) { setErrors({ ...err.errors, form: err.message }); }
    setBusy(false);
  };

  const methods = [...(shop?.rzpKeyId ? [['online', 'Online: UPI, QR, debit or credit card', '💳']] : [['phonepe', 'PhonePe', '📱'], ['gpay', 'Google Pay', '💳']]), ['cod', fulfilment === 'pickup' ? 'Cash at shop' : 'Cash on delivery', '💵']];
  const option = (checked, disabled) => `flex items-start gap-3 rounded-xl border p-3 ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${checked ? 'border-brand-500 bg-brand-50' : 'border-ink-100'}`;

  return (
    <section className="mx-auto grid max-w-5xl gap-6 px-4 py-8 lg:grid-cols-5" aria-labelledby="cart-t">
      <Seo title="Checkout" noindex />
      <div className="lg:col-span-3">
        <h1 id="cart-t" className="text-2xl font-bold">Your cart</h1>
        <p className="text-sm text-ink-500">From <Link className="font-semibold text-brand-600" to={`/shops/${cart.shop.slug}`}>{cart.shop.name}</Link></p>
        <ul className="card mt-4 divide-y divide-ink-100">
          {list.map((i) => (
            <li key={i._id} className="flex items-center gap-3 p-4">
              <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-2xl">{i.image ? <img loading="lazy" decoding="async" src={img(i.image)} alt="" className="h-full w-full object-cover" /> : CATEGORY_EMOJI[i.category] || '🛒'}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-tight">{i.name}</p>
                <LocalName id={i.catalogId} />
                <p className="mb-1 text-xs text-ink-500">{rupee(i.price)} per {i.unit}</p>
                {i.measure ? (
                  <AmountPicker type={i.measure} value={i.amount} onChange={(n) => setQty(i._id, n)} label={i.name} />
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-lg border px-1">
                    <button className="px-2" aria-label={`Decrease ${i.name}`} onClick={() => setQty(i._id, i.qty - 1)}>−</button>
                    <span className="text-sm font-semibold">{i.qty}</span>
                    <button className="px-2" aria-label={`Increase ${i.name}`} onClick={() => setQty(i._id, i.qty + 1)}>+</button>
                  </div>
                )}
              </div>
              <div className="text-right">
                <p className="font-semibold">{rupee(lineTotal(i))}</p>
                <button className="text-xs text-red-600" onClick={() => setQty(i._id, 0)}>Remove</button>
              </div>
            </li>
          ))}
          <li className="flex justify-between px-4 pt-4 text-sm"><span>Items</span><span>{rupee(total)}</span></li>
          {fulfilment === 'delivery' && <li className="flex justify-between px-4 pt-1 text-sm"><span>Delivery{away !== null && ` (${away.toFixed(1)} km)`}</span><span>{fee ? rupee(fee) : 'Free'}</span></li>}
          <li className="flex justify-between p-4 text-lg font-bold"><span>Total</span><span>{rupee(grand)}</span></li>
        </ul>
      </div>

      <aside className="space-y-4 lg:col-span-2" aria-label="Delivery and payment">
        <fieldset className="card space-y-3 p-5">
          <legend className="sr-only">How will you get your order?</legend>
          <h2 id="step-how" className="font-bold">1. How will you get it?</h2>
          {(!shop || opt.pickup) && <label className={option(fulfilment === 'pickup')}>
            <input type="radio" name="how" className="mt-1" checked={fulfilment === 'pickup'} onChange={() => { setFulfilment('pickup'); clearError('fulfilment'); }} />
            <span><strong>🚶 I will collect it myself</strong><span className="block text-xs text-ink-500">We will notify you when it is ready.</span></span>
          </label>}
          <label className={option(fulfilment === 'delivery', !canDeliver)}>
            <input type="radio" name="how" className="mt-1" disabled={!canDeliver} checked={fulfilment === 'delivery'} onChange={() => { setFulfilment('delivery'); clearError('fulfilment'); }} />
            <span><strong>🛵 Home delivery{opt.delivery && opt.perKm > 0 ? '' : ' (free)'}</strong>
              <span className="block text-xs text-ink-500">
                {!shop ? 'Checking…' : !opt.delivery ? 'This shop offers pickup only.' : <>Free within 1 km{opt.perKm > 0 ? `, then ₹${opt.perKm} per km` : ''}; up to {opt.maxKm} km. You are {away === null ? 'not located' : `${away.toFixed(1)} km away`}.{away !== null && canDeliver && <span className="block font-semibold text-ink-700">{feeBreakdown(shop, away)}</span>}</>}
              </span>
            </span>
          </label>
          {shop && opt.delivery && !canDeliver && <p className="text-xs text-ink-500">Wrong location? <Link to="/location" className="font-semibold text-brand-600">Update your pin</Link></p>}
          {errors.fulfilment && <p className="err" role="alert">{errors.fulfilment}</p>}
          {fulfilment === 'delivery' && (
            <>
              <label className="block text-sm font-medium">Delivery address
                <textarea className={`input mt-1 ${errors.deliveryAddress ? 'input-error' : ''}`} rows={3} value={address} onChange={(e) => { setAddress(e.target.value); clearError('deliveryAddress'); }} />
              </label>
              {errors.deliveryAddress && <p className="err" role="alert">{errors.deliveryAddress}</p>}
            </>
          )}
          {opt.delivery && shop && user.location && <DeliveryMap shop={shop.location} maxKm={opt.maxKm} me={user.location} height={200} />}
          {fulfilment === 'pickup' && shop && <address className="rounded-lg bg-ink-50 p-3 text-sm not-italic text-ink-700">Collect from: {shop.address}</address>}
        </fieldset>

        <fieldset className="card space-y-3 p-5">
          <legend className="sr-only">Payment method</legend>
          <h2 id="step-pay" className="font-bold">2. Pay with</h2>
          {methods.map(([k, l, ic]) => (
            <label key={k} className={option(method === k)}>
              <input type="radio" name="pay" className="mt-1" checked={method === k} onChange={() => { setMethod(k); clearError('paymentMethod'); }} /> <span aria-hidden="true">{ic}</span> {l}
            </label>
          ))}
          {errors.paymentMethod && <p className="err" role="alert">{errors.paymentMethod}</p>}
          {method && method !== 'cod' && method !== 'online' && (
            <p role="status" className="rounded-lg bg-ink-50 p-3 text-sm text-ink-700">
              {!shop || payee === undefined ? 'Checking the shop\'s QR…'
                : isBusiness(payee) && isPhone() ? `Your order is placed and ${APP_NAME[method]} opens with ${rupee(grand)} filled in.`
                : payee || qrFile ? 'Your order is placed first; the next page shows a QR with the amount and how to pay.'
                : `This shop has not uploaded a ${APP_NAME[method]} QR. Please choose cash.`}
            </p>
          )}
        </fieldset>
        {errors.form && <p role="alert" className="alert alert-error">{errors.form}</p>}
        <button className="btn w-full py-3 text-base" onClick={place} disabled={busy}>{busy ? 'Placing order…' : method && method !== 'cod' ? `Pay ${rupee(grand)}${APP_NAME[method] ? ` with ${APP_NAME[method]}` : ''}` : `Place order · ${rupee(grand)}`}</button>
      </aside>
    </section>
  );
}
