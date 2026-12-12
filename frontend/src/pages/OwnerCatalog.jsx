import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import ImageSearch from '../components/ImageSearch.jsx';
import LocalName from '../components/LocalName.jsx';
import { api, img, rupee, CATEGORY_EMOJI } from '../lib/api.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function Item({ item, product, onSaved }) {
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState(item.unit);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (product) { setPrice(String(product.price)); setUnit(product.unit); } }, [product?.price, product?.unit]);
  const changed = product ? Number(price) !== product.price || unit !== product.unit : true;

  const save = async (e) => {
    e.preventDefault();
    if (!(Number(price) > 0)) return setError('Enter your price');
    setBusy(true); setError('');
    try { await api('/products/catalog', { method: 'POST', body: { catalogId: item.id, price, unit } }); await onSaved(); }
    catch (err) { setError(err.message); }
    setBusy(false);
  };
  const remove = async () => { await api(`/products/${product._id}`, { method: 'DELETE' }); setPrice(''); setUnit(item.unit); await onSaved(); };

  return (
    <article className={`card flex h-full flex-col p-3 ${product ? 'border-green-500' : ''}`}>
      <div className="flex gap-3">
        <img src={img(`catalog/${item.image}`)} alt={item.name} loading="lazy" className="h-20 w-20 shrink-0 rounded-xl bg-brand-50 object-cover" />
        <div className="min-w-0">
          <h3 className="font-semibold leading-tight">{item.name}</h3>
          <LocalName id={item.id} />
          {product && <span className="chip mt-1 bg-green-100 text-green-700">✓ In your shop · {rupee(product.price)}</span>}
        </div>
      </div>
      <form onSubmit={save} noValidate className="mt-auto flex items-end gap-2 pt-3">
        <label className="w-24 text-xs font-semibold">Quantity<input className="input mt-1 px-2 py-1.5" value={unit} onChange={(e) => setUnit(e.target.value)} /></label>
        <label className="flex-1 text-xs font-semibold">Price ₹<input type="number" min="1" step="0.5" className={`input mt-1 px-2 py-1.5 ${error ? 'input-error' : ''}`} value={price} onChange={(e) => { setPrice(e.target.value); setError(''); }} /></label>
        <button className="btn px-3 py-1.5" disabled={busy || (product && !changed)}>{product ? 'Update' : 'Add'}</button>
        {product && <button type="button" className="btn-outline px-2 py-1.5 text-red-600" aria-label={`Remove ${item.name}`} onClick={remove}>✕</button>}
      </form>
      {error && <p className="err" role="alert">{error}</p>}
    </article>
  );
}

export default function OwnerCatalog() {
  const { user, refresh } = useAuth();
  const { items, searchText } = useCatalog();
  const [products, setProducts] = useState(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [show, setShow] = useState('');
  const [matches, setMatches] = useState(null);
  const [limit, setLimit] = useState(30);
  const [msg, setMsg] = useState(null);

  const load = useCallback(() => api('/products').then((d) => setProducts(d.products)).catch((e) => setMsg({ ok: false, text: e.message })), []);
  useEffect(() => { load(); refresh(); }, [load, refresh]);
  if (!products || !items.length) return <p className="p-10 text-center text-ink-500">{msg?.text || 'Loading items…'}</p>;

  const mine = new Map(products.filter((p) => p.catalogId).map((p) => [p.catalogId, p]));
  const categories = [...new Set(items.map((i) => i.category))];
  const approval = user.shop?.approval;
  let shown = matches ? matches.map((id) => items.find((i) => i.id === id)).filter(Boolean) : items;
  shown = shown.filter((i) => (!category || i.category === category) && (!show || (show === 'added') === mine.has(i.id)) && searchText(i).includes(q.trim().toLowerCase()));

  const goLive = async () => {
    try {
      await api('/products/shop/submit', { method: 'POST' });
      await refresh();
      setMsg({ ok: true, text: 'Sent! Your shop will go live after the admin approves it.' });
    } catch (e) { setMsg({ ok: false, text: e.message }); }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 pb-32" aria-labelledby="cat-t">
      <Seo title="Add items to your shop" noindex />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="cat-t" className="text-2xl font-bold">Choose your items &amp; set prices</h1>
          <p className="text-sm text-ink-500">Only items with your price are shown to customers. {items.length} ready-made items.</p>
        </div>
        <Link to="/owner/products/new" className="btn-outline">📸 Item not in list? Add with photo</Link>
      </header>

      <div className="card mt-4 space-y-3 p-4" role="search">
        <div className="flex flex-wrap gap-3">
          <input type="search" className="input max-w-sm flex-1" placeholder="Search by name (English, हिंदी, मराठी…)" aria-label="Search items" value={q} onChange={(e) => { setQ(e.target.value); setLimit(30); }} />
          <select className="input w-auto" aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setLimit(30); }}>
            <option value="">All categories</option>{categories.map((c) => <option key={c} value={c}>{CATEGORY_EMOJI[c]} {c}</option>)}
          </select>
          <select className="input w-auto" aria-label="Added or not" value={show} onChange={(e) => setShow(e.target.value)}>
            <option value="">All items</option><option value="added">In my shop ({mine.size})</option><option value="new">Not added yet</option>
          </select>
        </div>
        <ImageSearch candidates={items.filter((i) => i.photo).map((i) => ({ key: i.id, src: img(`catalog/${i.image}`) }))} onResult={setMatches} />
      </div>

      {shown.length === 0 ? <p className="mt-8 text-ink-500">Nothing found. <Link to="/owner/products/new" className="font-semibold text-brand-600">Add it with your own photo</Link></p> : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.slice(0, limit).map((i) => <li key={i.id}><Item item={i} product={mine.get(i.id)} onSaved={load} /></li>)}
        </ul>
      )}
      {shown.length > limit && <button type="button" className="btn-outline mt-5 w-full" onClick={() => setLimit(limit + 30)}>Show more ({shown.length - limit} left)</button>}
      {msg && <p role="alert" className={`alert pop fixed bottom-24 left-4 right-4 z-[1500] mx-auto max-w-md ${msg.ok ? 'alert-success' : 'alert-error'}`}>{msg.text}</p>}

      <aside className="fixed inset-x-0 bottom-0 z-[1000] border-t border-ink-100 bg-white p-3 shadow-lift" aria-label="Shop status">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <p className="text-sm"><strong>{products.length}</strong> item(s) in your shop</p>
          {approval === 'draft' || approval === 'rejected'
            ? <button type="button" className="btn px-6 py-3 text-base" disabled={!products.length} onClick={goLive}>🚀 Make my shop live</button>
            : approval === 'pending' ? <p className="chip bg-yellow-100 text-yellow-800">⏳ Waiting for admin approval — your shop goes live after that</p>
              : <Link to="/owner" className="btn">Go to orders →</Link>}
        </div>
      </aside>
    </section>
  );
}
