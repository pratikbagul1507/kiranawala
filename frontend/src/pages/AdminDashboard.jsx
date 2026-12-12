import { useCallback, useEffect, useState } from 'react';
import Seo from '../components/Seo.jsx';
import AdminShopCard, { STATUS } from '../components/AdminShopCard.jsx';
import AdminShopForm from '../components/AdminShopForm.jsx';
import { api } from '../lib/api.js';

const PRICE_LABELS = [['month', '1 month ₹'], ['half', '6 months ₹'], ['year', '1 year ₹']];

function PaymentSettings({ settings, onDone }) {
  const [f, setF] = useState(settings);
  const save = async (e) => {
    e.preventDefault();
    try { await api('/admin/settings', { method: 'PUT', body: f }); await onDone('Payment settings saved'); }
    catch (err) { await onDone(err.message, false); }
  };
  return (
    <details className="card mt-4 p-4">
      <summary className="cursor-pointer font-bold">⚙️ Payment number and plan prices <span className="text-sm font-normal text-ink-500">(PhonePe {settings.payNumber})</span></summary>
      {f.payNumber.length !== 10 && <p className="alert alert-warn mt-3">This number is not 10 digits. Please check it, or shop owners may be unable to pay you.</p>}
      <form onSubmit={save} className="mt-3 grid gap-3 sm:grid-cols-4">
        <label className="text-xs font-semibold">PhonePe number<input className="input mt-1" value={f.payNumber} onChange={(e) => setF({ ...f, payNumber: e.target.value })} /></label>
        {PRICE_LABELS.map(([k, l]) => <label key={k} className="text-xs font-semibold">{l}<input type="number" min="1" className="input mt-1" value={f.prices[k]} onChange={(e) => setF({ ...f, prices: { ...f.prices, [k]: e.target.value } })} /></label>)}
        <button className="btn sm:col-span-4">Save</button>
      </form>
    </details>
  );
}

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState(null); // null = closed, {} = new, shop = edit
  const [msg, setMsg] = useState(null);

  const load = useCallback(() => api('/admin/shops').then(setData).catch((e) => setMsg({ ok: false, text: e.message })), []);
  useEffect(() => { load(); const t = setInterval(() => document.hidden || load(), 15000); return () => clearInterval(t); }, [load]);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 5000); return () => clearTimeout(t); }, [msg]);
  const done = async (text, ok = true) => { setMsg({ ok, text }); await load(); };

  if (!data) return <p className="p-10 text-center text-ink-500">{msg?.text || 'Loading…'}</p>;
  const { shops, plans, settings } = data;
  const count = (...s) => shops.filter((x) => s.includes(x.access.status)).length;
  const tiles = [
    ['Total shops', shops.length, ''], ['To verify', count('pending'), 'pending'], ['Live free', count('free'), 'free'],
    ['Subscribed', count('active'), 'active'], ['Expiring', count('expiring'), 'expiring'], ['Expired / due', count('expired', 'unpaid'), 'due'],
  ];
  const words = q.trim().toLowerCase();
  const rank = (s) => (s.access.status === 'pending' ? 0 : s.paymentClaim?.txnId ? 1 : s.access.status === 'expiring' ? 2 : 3);
  const shown = shops
    .filter((s) => !filter || (filter === 'due' ? ['expired', 'unpaid'].includes(s.access.status) : s.access.status === filter))
    .filter((s) => [s.name, s.city, s.state, s.owner?.firstName, s.owner?.lastName, s.owner?.mobile, s.owner?.email].join(' ').toLowerCase().includes(words))
    .sort((a, b) => rank(a) - rank(b));
  const warnings = shops.filter((s) => s.access.status === 'expiring');

  return (
    <section className="mx-auto max-w-5xl px-4 py-8" aria-labelledby="ad-t">
      <Seo title="Admin dashboard" noindex />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="eyebrow">Admin</p><h1 id="ad-t" className="text-3xl font-extrabold">Shops on KiranaWala</h1></div>
        <button className="btn" onClick={() => setForm(form ? null : {})}>+ Add shop</button>
      </header>
      {warnings.length > 0 && <p role="status" className="alert alert-warn mt-4">Plan ending soon: {warnings.map((s) => `${s.name} (${s.access.daysLeft === 0 ? 'today' : `${s.access.daysLeft} days`})`).join(', ')}</p>}
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map(([l, v, k]) => <li key={l}><button type="button" onClick={() => setFilter(k)} className={`card w-full p-3 text-left ${filter === k ? 'border-brand-500 ring-2 ring-brand-100' : ''}`}><span className="block text-xs text-ink-500">{l}</span><strong className="text-2xl font-extrabold">{v}</strong></button></li>)}
      </ul>
      <PaymentSettings settings={settings} onDone={done} />
      {form && <AdminShopForm key={form._id || 'new'} shop={form._id ? form : null} onCancel={() => setForm(null)} onSaved={async (t) => { setForm(null); await done(t); }} />}
      <div className="mt-5 flex flex-wrap gap-3" role="search">
        <input type="search" className="input max-w-md" placeholder="Search shop, owner, mobile, email or city…" aria-label="Search shops" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All statuses</option><option value="due">Expired / payment due</option>
          {Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      {shown.length === 0 ? <p className="mt-6 text-ink-500">No shops found.</p> : (
        <ul className="mt-4 space-y-3">{shown.map((s) => <li key={s._id}><AdminShopCard shop={s} plans={plans} onDone={done} onEdit={(x) => { setForm(x); window.scrollTo({ top: 0, behavior: 'smooth' }); }} /></li>)}</ul>
      )}
      {msg && <p role="alert" className={`alert pop fixed bottom-4 left-4 z-[3500] max-w-sm ${msg.ok ? 'alert-success' : 'alert-error'}`}>{msg.text}</p>}
    </section>
  );
}
