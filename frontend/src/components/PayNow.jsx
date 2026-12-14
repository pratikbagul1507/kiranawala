import { useState } from 'react';
import { api } from '../lib/api.js';
import { compressImage } from '../lib/compress.js';
import { checkReceipt, readReceipt } from '../lib/receipt.js';
import { Spinner } from './Busy.jsx';
import UpiPay, { APP_NAME } from './UpiPay.jsx';

// Customer's side of a QR payment: pay, then send the UTR / screenshot and confirm.
export default function PayNow({ order, onDone }) {
  const proof = order.paymentProof;
  const [utr, setUtr] = useState('');
  const [shot, setShot] = useState(null);
  const [shotUtr, setShotUtr] = useState('');
  const [reading, setReading] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [change, setChange] = useState(false);
  const code = `#${order._id.slice(-6).toUpperCase()}`;

  if (proof?.status === 'submitted' && !change) return (
    <section className="card p-5" role="status">
      <h2 className="font-bold">⏳ Payment sent for checking</h2>
      <p className="mt-2 text-sm">UTR <strong>{proof.utr}</strong>. The shop will check its payment app and confirm. You will get a notification.</p>
      <button type="button" className="mt-2 text-xs font-semibold text-brand-600" onClick={() => setChange(true)}>I sent a wrong UTR — change it</button>
    </section>
  );

  const pick = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setShot(null); setShotUtr(''); setMsg(''); setReading(true);
    try {
      const found = checkReceipt(await readReceipt(file), { amount: order.total, orderedAt: order.createdAt });
      if (found.error) setMsg(found.error);
      else {
        setShot(await compressImage(file, 1600, 0.9));
        setShotUtr(found.utr);
        if (found.utr) setUtr(found.utr);
      }
    } catch { setMsg('The screenshot could not be read. Please type the UTR number instead.'); }
    setReading(false);
  };

  const confirm = async (e) => {
    e.preventDefault();
    const n = utr.replace(/\s/g, '');
    if (!/^\d{12}$/.test(n)) return setMsg('Enter the 12-digit UTR number (in the receipt of your payment app)');
    if (shotUtr && n !== shotUtr) return setMsg(`The screenshot shows UTR ${shotUtr}. It does not match the number you typed.`);
    setBusy(true); setMsg('');
    const fd = new FormData();
    fd.append('utr', n);
    if (shot) fd.append('screenshot', shot);
    try { await api(`/orders/${order._id}/proof`, { method: 'POST', form: fd }); setChange(false); await onDone(); }
    catch (err) { setMsg(err.message); }
    setBusy(false);
  };

  return (
    <section className="card p-5" aria-labelledby="paynow-t">
      <h2 id="paynow-t" className="font-bold">💳 Pay by {APP_NAME[order.paymentMethod]} QR</h2>
      {proof?.status === 'rejected' && <p role="alert" className="alert alert-error mt-3">The shop did not accept your last payment: {proof.reason}</p>}
      <div className="mt-3"><UpiPay shop={order.shop} method={order.paymentMethod} amount={order.total} note={`KiranaWala order ${code}`} /></div>
      <form onSubmit={confirm} noValidate className="mt-4 space-y-3 border-t border-ink-100 pt-4">
        <p className="text-sm font-semibold">After paying</p>
        <label className="block text-sm font-medium">Upload the payment screenshot (optional)
          <input type="file" accept="image/png,image/jpeg,image/webp" className="input mt-1" onChange={pick} disabled={reading} />
        </label>
        {reading && <p role="status" className="text-xs text-ink-500"><Spinner /> Checking the screenshot… this can take a little while.</p>}
        {shot && <p className="text-xs font-semibold text-green-700">✓ Screenshot matches ₹{order.total}</p>}
        <label className="block text-sm font-medium">UTR number (12 digits)
          <input className="input mt-1" inputMode="numeric" maxLength={14} value={utr} onChange={(e) => { setUtr(e.target.value); setMsg(''); }} />
        </label>
        {msg && <p role="alert" className="err">{msg}</p>}
        <button className="btn w-full py-3" disabled={busy || reading}>{busy ? 'Sending…' : '✅ Confirm payment'}</button>
      </form>
    </section>
  );
}
