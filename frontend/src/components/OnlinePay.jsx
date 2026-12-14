import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { rupee } from '../lib/api.js';
import { payOnline } from '../lib/razorpay.js';

// Pay button for an online (Razorpay) order. Opens by itself straight after checkout.
export default function OnlinePay({ order, onDone }) {
  const { state, pathname } = useLocation();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const opened = useRef(false);

  const pay = async () => {
    setBusy(true); setMsg('');
    try {
      if (await payOnline(order._id)) return nav('/orders', { state: { paid: order._id } });
      setMsg('Payment not completed. You can try again.');
    } catch (e) { setMsg(e.message); }
    setBusy(false);
    onDone();
  };

  useEffect(() => {
    if (!state?.payNow || opened.current) return;
    opened.current = true;
    nav(pathname, { replace: true, state: { placed: true } });
    pay();
  }, []);

  return (
    <section className="card p-5" aria-labelledby="online-t">
      <h2 id="online-t" className="font-bold">💳 Pay online</h2>
      <p className="mt-1 text-sm text-ink-500">UPI (PhonePe, Google Pay, QR), debit card, credit card or netbanking.</p>
      <button type="button" className="btn mt-3 w-full py-3" onClick={pay} disabled={busy}>{busy ? 'Opening payment…' : `Pay ${rupee(order.total)}`}</button>
      {msg && <p role="status" className="mt-2 text-sm text-ink-700">{msg}</p>}
    </section>
  );
}
