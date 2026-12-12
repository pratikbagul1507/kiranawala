import { useState } from 'react';
import { api, whatsappLink, STATUS_LABEL } from '../lib/api.js';
import PaymentBox from './PaymentBox.jsx';
import { useDialog } from '../context/DialogContext.jsx';

function nextStep(order) {
  const pickup = order.fulfilment === 'pickup';
  return {
    placed: ['accepted', 'Accept order'],
    accepted: ['packed', 'Mark packed'],
    packed: pickup ? ['ready', '✅ Order ready - call customer'] : ['out_for_delivery', 'Out for delivery'],
    ready: ['delivered', 'Customer collected it'],
    out_for_delivery: ['delivered', '✅ Mark order complete'],
  }[order.status];
}

// Buttons the shop owner uses to move an order forward and inform the customer
export default function OrderActions({ order, onDone }) {
  const { prompt } = useDialog();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (path, options, success) => {
    setBusy(true); setMsg('');
    try { await api(`/orders/${order._id}${path}`, options); setMsg(success); await onDone(); }
    catch (e) { setMsg(e.message); }
    setBusy(false);
  };
  const next = nextStep(order);
  const c = order.customer;
  const text = `Namaste ${c?.firstName || ''}, your order #${order._id.slice(-6).toUpperCase()} from ${order.shop?.name}: ${STATUS_LABEL[order.status]}.${order.status === 'ready' ? ' Please come and collect it.' : ''}`;

  return (
    <div>
      <div className="mt-3 flex flex-wrap gap-2">
        {next && <button type="button" className="btn px-3 py-1.5" disabled={busy} onClick={() => run('/status', { method: 'PATCH', body: { status: next[0] } }, 'Updated. Customer has been notified.')}>{next[1]}</button>}
        {order.status !== 'placed' && <button type="button" className="btn-outline px-3 py-1.5" disabled={busy} onClick={() => run('/notify', { method: 'POST' }, 'Notification sent to customer ✓')}>🔔 Inform customer</button>}
        {c?.mobile && <a className="btn-outline px-3 py-1.5" target="_blank" rel="noopener noreferrer" href={whatsappLink(c.mobile, text)}>💬 WhatsApp</a>}
        {['placed', 'accepted'].includes(order.status) && <button type="button" className="btn-outline px-3 py-1.5 text-red-600" disabled={busy} onClick={async () => {
          const reason = await prompt({ danger: true, title: 'Cancel this order?', message: 'The customer will see your reason.', placeholder: 'Reason for cancelling', confirmText: 'Cancel order' });
          if (reason) run('/status', { method: 'PATCH', body: { status: 'cancelled', reason } }, 'Order cancelled');
        }}>Cancel</button>}
      </div>
      <PaymentBox order={order} owner onDone={onDone} />
      {msg && <p role="status" className="mt-2 text-xs font-medium text-ink-700">{msg}</p>}
    </div>
  );
}
