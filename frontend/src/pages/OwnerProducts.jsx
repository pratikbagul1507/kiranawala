import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import { api, img, rupee, CATEGORY_EMOJI } from '../lib/api.js';
import { useDialog } from '../context/DialogContext.jsx';
import ImageSearch from '../components/ImageSearch.jsx';
import LocalName from '../components/LocalName.jsx';
import { useCatalog } from '../context/CatalogContext.jsx';

export default function OwnerProducts() {
  const [products, setProducts] = useState(null);
  const { confirm } = useDialog();
  const { searchText } = useCatalog();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [matches, setMatches] = useState(null);
  const load = () => api('/products').then((d) => setProducts(d.products));
  useEffect(() => { load(); }, []);
  const del = async (p) => { if (await confirm({ danger: true, title: `Delete ${p.name}?`, confirmText: 'Delete' })) { await api(`/products/${p._id}`, { method: 'DELETE' }); load(); } };
  const stock = async (p) => {
    const fd = new FormData(); ['name', 'category', 'unit', 'price'].forEach((k) => fd.append(k, p[k])); fd.append('inStock', !p.inStock);
    await api(`/products/${p._id}`, { method: 'PUT', form: fd }); load();
  };
  const all = products || [];
  const ordered = matches ? matches.map((id) => all.find((p) => p._id === id)).filter(Boolean) : all;
  const shown = ordered.filter((p) => (!category || p.category === category) && (!stockFilter || (stockFilter === 'in') === p.inStock) && searchText(p).includes(q.trim().toLowerCase()));
  return (
    <section className="mx-auto max-w-5xl px-4 py-8" aria-labelledby="op-t">
      <Seo title="My products" noindex />
      <header className="flex items-center justify-between"><h1 id="op-t" className="text-2xl font-bold">My products</h1><Link to="/owner/products/new" className="btn">+ Add product</Link></header>
      {all.length > 0 && (
        <div className="card mt-4 space-y-3 p-4" role="search">
          <div className="flex flex-wrap gap-3">
            <input type="search" className="input max-w-sm flex-1" placeholder="Search by product name" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="input w-auto" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>{[...new Set(all.map((p) => p.category))].map((c) => <option key={c}>{c}</option>)}
            </select>
            <select className="input w-auto" aria-label="Stock" value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}>
              <option value="">Any stock</option><option value="in">In stock</option><option value="out">Out of stock</option>
            </select>
          </div>
          <ImageSearch candidates={all.filter((p) => p.image).map((p) => ({ key: p._id, src: img(p.image) }))} onResult={setMatches} />
        </div>
      )}
      {all.length > 0 && shown.length === 0 && <p className="mt-6 text-ink-500">No product matches.</p>}
      {!products ? <p className="mt-6 text-ink-500">Loading…</p> : products.length === 0 ? <p className="mt-6 text-ink-500">No products yet.</p> : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {shown.map((p) => (
            <li key={p._id}><article className="card flex gap-3 p-3">
              <figure className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-2xl">{p.image ? <img loading="lazy" decoding="async" src={img(p.image)} alt={p.name} className="h-full w-full object-cover" /> : CATEGORY_EMOJI[p.category] || '🛒'}</figure>
              <div className="flex-1"><h2 className="font-semibold leading-tight">{p.name}</h2><LocalName id={p.catalogId} /><p className="text-xs text-ink-500">{p.unit} · {p.category}</p><p className="font-bold">{rupee(p.price)}</p></div>
              <div className="flex flex-col items-end gap-1 text-xs">
                <button className={`rounded px-2 py-0.5 ${p.inStock ? 'bg-green-100 text-green-700' : 'bg-gray-200'}`} onClick={() => stock(p)}>{p.inStock ? 'In stock' : 'Out of stock'}</button>
                <Link className="text-brand-600" to={`/owner/products/${p._id}/edit`}>Edit</Link>
                <button className="text-red-600" onClick={() => del(p)}>Delete</button>
              </div>
            </article></li>
          ))}
        </ul>
      )}
    </section>
  );
}
