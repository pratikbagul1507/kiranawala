import { useState } from 'react';
import { api, img, rupee } from '../lib/api.js';
import { useDialog } from '../context/DialogContext.jsx';

// Owner's side: look in the payment app, then accept or reject what the customer sent.
export default function ProofCheck({ order, onDone }) {
  const { confirm } = useDialog();
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const proof = order.paymentProof;
  if (proof?.status !== 'submitted' || order.paymentStatus === 'paid') return null;

  const decide = async (decision) => {
    if (decision === 'accept' && !(await confirm({ icon: '💰', title: `Is ${rupee(order.total)} in your account?`, message: `Look for UTR ${proof.utr} in your PhonePe / Google Pay history. Accept only if you see it.`, confirmText: 'Yes, received' }))) return;
    setBusy(true); setMsg('');
    try { await api(`/orders/${order._id}/proof/${decision}`, { method: 'POST', body: { reason } }); await onDone(); }
    catch (e) { setMsg(e.message); }
    setBusy(false);
  };

  return (
    <div className="mt-3 rounded-xl border-2 border-yellow-400 bg-yellow-50 p-3 text-sm">
      <p className="font-bold">💰 Customer says {rupee(order.total)} is paid — please check</p>
      <p className="mt-1">UTR <strong className="select-all">{proof.utr}</strong></p>
      {proof.warning && <p className="mt-1 font-semibold text-red-600">⚠️ {proof.warning}</p>}
      {proof.image && <a className="mt-1 inline-block font-semibold text-brand-600 underline" href={img(proof.image)} target="_blank" rel="noopener noreferrer">View screenshot</a>}
      <p className="mt-1 text-xs text-ink-500">A screenshot can be faked. Trust only your own payment app.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn bg-green-600 hover:bg-green-700" disabled={busy} onClick={() => decide('accept')}>✅ Money received</button>
        <button type="button" className="btn-outline text-red-600" disabled={busy} onClick={() => decide('reject')}>❌ Not received</button>
      </div>
      <input className="input mt-2" maxLength={200} placeholder="Reason if not received (optional)" aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      {msg && <p className="err" role="alert">{msg}</p>}
    </div>
  );
}
