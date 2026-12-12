import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import { CardSkeletons, Empty } from '../components/Skeleton.jsx';
import { api, img } from '../lib/api.js';
import { offerText } from '../lib/delivery.js';

export default function Shops() {
  const [shops, setShops] = useState(null);
  const [filters, setFilters] = useState({ states: [], cities: [] });
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api('/shops/filters').then(setFilters).catch(() => {}); }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      const p = new URLSearchParams({ ...(q && { q }), ...(state && { state }), ...(city && { city }), ...(openOnly && { openOnly: 'true' }) });
      api(`/shops?${p}`).then((d) => { setShops(d.shops); setError(''); }).catch((e) => setError(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [q, state, city, openOnly]);

  return (
    <section className="mx-auto max-w-6xl px-4 py-10" aria-labelledby="shops-title">
      <Seo title="Shops near you" noindex />
      <p className="eyebrow">Discover</p>
      <h1 id="shops-title" className="mt-1 text-3xl font-extrabold">Kirana stores near you</h1>

      <form className="card mt-5 grid gap-3 p-4 md:grid-cols-5" role="search" onSubmit={(e) => e.preventDefault()}>
        <input className="input md:col-span-2" type="search" placeholder="🔍  Search shop, area, city or pincode…" aria-label="Search shops" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" aria-label="Filter by state" value={state} onChange={(e) => setState(e.target.value)}>
          <option value="">All states</option>{filters.states.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="input" aria-label="Filter by city" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">All cities</option>{filters.cities.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-4 w-4 accent-brand-500" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} /> Open now</label>
      </form>

      {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
      {!shops ? <CardSkeletons /> : shops.length === 0 ? (
        <Empty title="No shops found">Try a different search or clear the filters.</Empty>
      ) : (
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map((s) => (
            <li key={s._id}>
              <article className="card group h-full overflow-hidden transition hover:-translate-y-1 hover:shadow-lift">
                <Link to={`/shops/${s.slug}`} className="block">
                  <div className="relative h-36 bg-gradient-to-br from-brand-100 to-orange-50">
                    {s.image
                      ? <img src={img(s.image)} alt={`${s.name} shop front`} loading="lazy" className="h-full w-full object-cover" />
                      : <span className="flex h-full items-center justify-center text-5xl opacity-70" aria-hidden="true">🏪</span>}
                    <span className={`chip absolute right-3 top-3 ${s.isOpen ? 'bg-green-100 text-green-700' : 'bg-ink-100 text-ink-700'}`}>{s.isOpen ? '● Open' : 'Closed'}</span>
                    {s.distanceKm !== undefined && <span className="chip absolute bottom-3 left-3 bg-white/95 text-brand-600 shadow">📍 {s.distanceKm} km</span>}
                  </div>
                  <div className="p-5">
                    <h2 className="text-lg font-bold group-hover:text-brand-600">{s.name}</h2>
                    <address className="mt-1 text-sm not-italic text-ink-500">{[s.area, s.city, s.state].filter(Boolean).join(', ')}{s.pincode && ` – ${s.pincode}`}</address>
                    <p className="mt-2 text-xs font-semibold text-ink-700">{offerText(s)}</p>
                  </div>
                </Link>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
