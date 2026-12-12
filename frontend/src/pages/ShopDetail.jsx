import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import ViewMap from '../components/ViewMap.jsx';
import DeliveryMap from '../components/DeliveryMap.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { deliveryOptions, feeFor, kmBetween, offerText, feeBreakdown } from '../lib/delivery.js';
import ProductCard from '../components/ProductCard.jsx';
import { useCatalog } from '../context/CatalogContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api, img, rupee, CATEGORY_EMOJI } from '../lib/api.js';

export default function ShopDetail() {
  const { slug } = useParams();
  const { cart, add, setQty, count, total } = useCart();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const { searchText } = useCatalog();
  const [swap, setSwap] = useState(null);

  useEffect(() => { api(`/shops/${slug}`).then(setData).catch((e) => setError(e.message)); }, [slug]);
  const groups = useMemo(() => {
    const g = {};
    (data?.products || []).filter((p) => searchText(p).includes(q.toLowerCase())).forEach((p) => (g[p.category] ||= []).push(p));
    return g;
  }, [data, q, searchText]);

  if (error) return <p role="alert" className="p-10 text-center text-red-600">{error}</p>;
  if (!data) return <p className="p-10 text-center text-ink-500">Loading…</p>;
  const { shop } = data;
  const deliv = deliveryOptions(shop);
  const away = user?.role === 'customer' ? kmBetween(shop, user.location) : null;
  const fee = away !== null ? feeFor(shop, away) : 0;

  const addItem = (p, amount) => {
    if (cart.shop && cart.shop._id !== shop._id && count > 0) { setSwap({ p, amount }); return; }
    add(shop, p, amount);
  };

  return (
    <article className="mx-auto max-w-6xl px-4 py-8 pb-28">
      <Seo title={shop.name} noindex />
      <header className="card overflow-hidden p-6">
        {shop.image && <img src={img(shop.image)} alt={`${shop.name} shop front`} className="-mx-6 -mt-6 mb-4 h-48 w-[calc(100%+3rem)] object-cover" />}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{shop.name}</h1>
            <address className="mt-1 text-sm not-italic text-ink-500">{shop.address}</address>
            <p className="mt-2 inline-block rounded-lg bg-green-50 px-3 py-1 text-sm font-semibold text-green-700">{offerText(shop)}</p>
            {away !== null && <p className="mt-2 text-sm font-semibold text-ink-700">📍 {away.toFixed(1)} km from you{deliv.delivery && (away > deliv.maxKm ? ' — outside delivery area (pickup only)' : ` — delivery ${fee === 0 ? 'free' : `₹${fee}`}`)}</p>}
            {away !== null && deliv.delivery && away > 1 && away <= deliv.maxKm && <p className="text-xs text-ink-500">{feeBreakdown(shop, away)}</p>}
            <p className="mt-1 text-sm text-ink-500">📞 <a href={`tel:${shop.mobile}`} className="text-brand-600">{shop.mobile}</a></p>
          </div>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${shop.isOpen ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-ink-500'}`}>{shop.isOpen ? 'Open' : 'Closed'}</span>
        </div>
        <section className="mt-4" aria-label="Shop location">
          {deliv.delivery ? <DeliveryMap shop={shop.location} maxKm={deliv.maxKm} me={user?.location} height={240} /> : <ViewMap points={[{ ...shop.location, label: shop.name }]} height={220} />}
          <a className="btn-outline mt-3" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${shop.location.lat},${shop.location.lng}`}>🧭 Get directions</a>
        </section>
      </header>

      <div className="mt-6"><input type="search" className="input max-w-md" placeholder="Search products in this shop…" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} /></div>

      {Object.keys(groups).length === 0 && <p className="mt-8 text-ink-500">No products found.</p>}
      {Object.entries(groups).map(([cat, items]) => (
        <section key={cat} className="mt-8" aria-labelledby={`c-${cat}`}>
          <h2 id={`c-${cat}`} className="text-lg font-bold">{CATEGORY_EMOJI[cat] || '🛒'} {cat}</h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <li key={p._id}><ProductCard p={p} inCart={cart.items[p._id]} open={shop.isOpen} onAdd={addItem} onSet={setQty} /></li>
            ))}
          </ul>
        </section>
      ))}

      {count > 0 && cart.shop && (
        <aside className="fixed inset-x-0 bottom-0 z-[1000] border-t border-ink-100 bg-white p-3 shadow-lg" aria-label="Cart summary">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="text-sm"><strong>{count} item{count > 1 && 's'}</strong> from {cart.shop.name} · <strong>{rupee(total)}</strong></p>
            <Link to="/cart" className="btn">View cart &amp; pay →</Link>
          </div>
        </aside>
      )}

      {swap && (
        <div role="dialog" aria-modal="true" aria-labelledby="swap-t" className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/40 p-4">
          <div className="card max-w-sm p-6">
            <h2 id="swap-t" className="text-lg font-bold">Start a new cart?</h2>
            <p className="mt-2 text-sm text-ink-500">Your cart has items from {cart.shop.name}. Adding from {shop.name} will clear it.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-outline" onClick={() => setSwap(null)}>Keep old cart</button>
              <button className="btn" onClick={() => { add(shop, swap.p, swap.amount); setSwap(null); }}>Start new cart</button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
