import { useState } from 'react';
import { api, img, rupee } from '../lib/api.js';
import { useDialog } from '../context/DialogContext.jsx';

export const STATUS = {
  draft: ['Setting up (not sent yet)', 'bg-ink-100 text-ink-700'], pending: ['Waiting verification', 'bg-yellow-100 text-yellow-800'], free: ['Live · Free', 'bg-green-100 text-green-700'],
  active: ['Live · Subscribed', 'bg-green-100 text-green-700'], expiring: ['Expiring soon', 'bg-orange-100 text-orange-700'],
  expired: ['Expired', 'bg-red-100 text-red-700'], unpaid: ['Payment due', 'bg-red-100 text-red-700'],
  rejected: ['Rejected', 'bg-ink-100 text-ink-700'], removed: ['Removed', 'bg-ink-100 text-ink-700'],
};
const ymd = (d) => new Date(d).toLocaleDateString('en-CA');
// today (or the current end date, if later) + plan length
const planDate = (until, months) => {
  const d = until && new Date(until) > new Date() ? new Date(until) : new Date();
  d.setMonth(d.getMonth() + months);
  return ymd(d);
};

export default function AdminShopCard({ shop, plans, onDone, onEdit }) {
  const { confirm, prompt } = useDialog();
  const claim = shop.paymentClaim?.txnId ? shop.paymentClaim : null;
  const [renew, setRenew] = useState(false);
  const [until, setUntil] = useState('');
  const a = shop.access;
  const o = shop.owner || {};

  const act = async (path, body, method = 'POST') => {
    try { const r = await api(`/admin/shops/${shop._id}${path}`, { method, body }); await onDone(r.message); setRenew(false); }
    catch (e) { await onDone(e.message, false); }
  };
  const openRenew = () => { setRenew(!renew); setUntil(planDate(a.until, plans.find((p) => p.id === claim?.plan)?.months || 1)); };

  return (
    <article className={`card p-4 ${a.status === 'pending' || claim ? 'border-brand-500' : ''}`}>
      <div className="flex gap-4">
        <figure className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-50 text-3xl">
          {shop.image ? <img loading="lazy" decoding="async" src={img(shop.image)} alt={shop.name} className="h-full w-full object-cover" /> : '🏪'}
        </figure>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{shop.name}</h2><span className={`chip ${STATUS[a.status][1]}`}>{STATUS[a.status][0]}</span></div>
          <p className="text-sm text-ink-700">{o.firstName} {o.lastName} · <a className="text-brand-600" href={`tel:${o.mobile}`}>{o.mobile}</a> · {o.email}</p>
          <address className="text-xs not-italic text-ink-500">{shop.address}</address>
          <p className="mt-1 text-xs text-ink-500">
            {shop.products} product(s) · joined {new Date(shop.createdAt).toLocaleDateString('en-IN')}
            {a.until && shop.billing === 'paid' && ` · valid till ${new Date(a.until).toLocaleDateString('en-IN')}`}
          </p>
          <p className="mt-1 flex flex-wrap gap-3 text-xs font-semibold text-brand-600">
            <a target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${shop.location.lat},${shop.location.lng}`}>📍 Map</a>
            {shop.qrPhonePe && <a target="_blank" rel="noreferrer" href={img(shop.qrPhonePe)}>PhonePe QR</a>}
            {shop.qrGPay && <a target="_blank" rel="noreferrer" href={img(shop.qrGPay)}>GPay QR</a>}
          </p>
        </div>
      </div>

      {claim && <p className="alert alert-warn mt-3">Says paid {rupee(claim.price)} · Txn {claim.txnId} · {new Date(claim.at).toLocaleString('en-IN')}. Check your PhonePe, then renew.</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {a.status === 'removed' ? <button className="btn" onClick={() => act('/restore')}>Restore shop</button> : (
          <>
            {(a.status === 'pending' || a.status === 'rejected') && (
              <>
                <button className="btn bg-green-600 hover:bg-green-700" onClick={async () => (await confirm({ icon: '🆓', title: `Approve ${shop.name} for FREE?`, message: 'The shop goes live now, with no subscription.' })) && act('/approve', { billing: 'free' })}>✓ Approve free</button>
                <button className="btn" onClick={async () => (await confirm({ icon: '💳', title: `Approve ${shop.name} as paid?`, message: 'The shop goes live only after a subscription date is set.' })) && act('/approve', { billing: 'paid' })}>✓ Approve with subscription</button>
              </>
            )}
            {a.status === 'pending' && <button className="btn-outline text-red-600" onClick={async () => { const reason = await prompt({ danger: true, title: 'Why reject this shop?', placeholder: 'The owner will see this', confirmText: 'Reject' }); if (reason) act('/reject', { reason }); }}>✕ Reject</button>}
            {!['draft', 'pending', 'rejected'].includes(a.status) && (
              <>
                <button className="btn" onClick={openRenew}>📅 Renew / set date</button>
                <button className="btn-outline" onClick={async () => (await confirm({ icon: '🔔', title: 'Send payment request?', message: `${shop.name} gets the plans and your PhonePe number.` })) && act('/request-payment')}>Send pay request</button>
                {shop.billing !== 'free' && <button className="btn-outline" onClick={async () => (await confirm({ icon: '🆓', title: 'Make this shop free?', message: 'It stays live with no end date.' })) && act('/free')}>Make free</button>}
                {a.live && <button className="btn-outline text-red-600" onClick={async () => (await confirm({ danger: true, title: `Stop ${shop.name} now?`, message: 'It goes offline until you set a new date.', confirmText: 'Stop' })) && act('/stop')}>Stop</button>}
              </>
            )}
            <button className="btn-outline" onClick={() => onEdit(shop)}>✏️ Edit</button>
            <button className="btn-outline text-red-600" onClick={async () => (await confirm({ danger: true, title: `Delete ${shop.name}?`, message: 'A shop with bills is only hidden; otherwise it is deleted for good.', confirmText: 'Delete' })) && act('', undefined, 'DELETE')}>🗑 Delete</button>
          </>
        )}
      </div>

      {renew && (
        <div className="mt-3 rounded-xl bg-ink-50 p-3">
          <div className="flex flex-wrap gap-2">
            {plans.map((p) => <button key={p.id} type="button" className={`chip border bg-white ${until === planDate(a.until, p.months) ? 'border-brand-500 text-brand-600' : 'border-ink-300'}`} onClick={() => setUntil(planDate(a.until, p.months))}>{p.label} · {rupee(p.price)}</button>)}
          </div>
          <label className="mt-2 block text-xs font-semibold">Shop can run till (including this day)
            <input type="date" className="input mt-1 max-w-xs" min={ymd(new Date())} value={until} onChange={(e) => setUntil(e.target.value)} />
          </label>
          <button type="button" className="btn mt-2" disabled={!until} onClick={() => act('/subscription', { until })}>Confirm renewal</button>
        </div>
      )}
    </article>
  );
}
