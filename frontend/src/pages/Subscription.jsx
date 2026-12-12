import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import { api, rupee } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const date = (d) => new Date(d).toLocaleDateString('en-IN');

export default function Subscription() {
  const { user, refresh } = useAuth();
  const [data, setData] = useState(null);
  const [plan, setPlan] = useState('');
  const [txnId, setTxnId] = useState('');
  const [msg, setMsg] = useState(null);

  const load = useCallback(() => api('/subscription').then(setData).catch((e) => setMsg({ ok: false, text: e.message })), []);
  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) { load(); refresh(); } }, 15000); return () => clearInterval(t); }, [load, refresh]);
  if (!data) return <p className="p-10 text-center text-ink-500">{msg?.text || 'Loading…'}</p>;
  const a = data.access;

  const status = {
    pending: ['alert-warn', 'Your shop is waiting for admin verification. It will appear on the website after approval.'],
    rejected: ['alert-error', `Your shop was not approved. ${user.shop?.rejectReason || ''}`],
    removed: ['alert-error', 'Your shop has been removed by the admin.'],
    free: ['alert-success', 'Your shop is live and free of charge.'],
    active: ['alert-success', `Your plan is active until ${a.until && date(a.until)}.`],
    expiring: ['alert-warn', `Your plan ends ${a.daysLeft === 0 ? 'today' : `in ${a.daysLeft} day(s)`} (${a.until && date(a.until)}). Renew now to stay online.`],
    expired: ['alert-error', `Your plan ended on ${a.until && date(a.until)}. Renew to open your shop again.`],
    unpaid: ['alert-warn', 'Your shop is verified. Pay for a plan to put it online.'],
  }[a.status];
  const canPay = ['active', 'expiring', 'expired', 'unpaid'].includes(a.status);
  const selected = data.plans.find((p) => p.id === plan);

  const submit = async (e) => {
    e.preventDefault();
    if (!plan) return setMsg({ ok: false, text: 'Select a plan' });
    if (txnId.trim().length < 6) return setMsg({ ok: false, text: 'Enter the PhonePe transaction ID' });
    try { const r = await api('/subscription/claim', { method: 'POST', body: { plan, txnId } }); setMsg({ ok: true, text: `${r.message}. Your shop is renewed as soon as the admin confirms the payment.` }); setTxnId(''); load(); }
    catch (err) { setMsg({ ok: false, text: err.message }); }
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-8" aria-labelledby="sub-t">
      <Seo title="Subscription" noindex />
      <h1 id="sub-t" className="text-2xl font-bold">Subscription</h1>
      <p role="status" className={`alert mt-4 ${status[0]}`}>{status[1]}</p>
      {a.locked && <p className="mt-3 text-sm text-ink-500">Your old bills are safe: <Link to="/billbook" className="font-semibold text-brand-600">open Bill book</Link></p>}

      {canPay && (
        <form onSubmit={submit} noValidate className="mt-6 space-y-5">
          <fieldset>
            <legend className="mb-3 font-bold">1. Choose a plan</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              {data.plans.map((p) => (
                <label key={p.id} className={`card relative cursor-pointer p-5 text-center transition hover:-translate-y-1 hover:shadow-lift ${plan === p.id ? 'border-brand-500 ring-2 ring-brand-500' : ''}`}>
                  <input type="radio" name="plan" className="sr-only" checked={plan === p.id} onChange={() => { setPlan(p.id); setMsg(null); }} />
                  {p.id === 'year' && <span className="chip absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap bg-brand-500 text-white">Best value</span>}
                  <span className="block text-sm font-semibold text-ink-500">{p.label}</span>
                  <strong className="mt-1 block text-3xl font-extrabold">{rupee(p.price)}</strong>
                  <span className="mt-1 block text-xs text-ink-500">{rupee(Math.round(p.price / p.months))} per month</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="card p-5">
            <h2 className="font-bold">2. Pay by PhonePe</h2>
            <p className="mt-2 rounded-2xl bg-gradient-to-r from-brand-500 to-orange-400 p-4 text-center text-white">
              <span className="block text-sm">Pay {selected ? rupee(selected.price) : 'the plan amount'} to PhonePe number</span>
              <strong className="block text-3xl font-extrabold tracking-wider">{data.payNumber}</strong>
            </p>
            <label className="mt-4 block text-sm font-semibold">3. Enter the transaction ID after paying
              <input className="input mt-1" value={txnId} onChange={(e) => { setTxnId(e.target.value); setMsg(null); }} />
            </label>
            <button className="btn mt-3 w-full">I have paid</button>
          </div>
        </form>
      )}
      {data.claim && <p className="alert alert-warn mt-4">Payment of {rupee(data.claim.price)} (Txn {data.claim.txnId}) is waiting for admin verification.</p>}
      {msg && <p role="status" className={`alert mt-4 ${msg.ok ? 'alert-success' : 'alert-error'}`}>{msg.text}</p>}
    </section>
  );
}
