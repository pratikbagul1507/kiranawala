import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../lib/api.js';

// Number of payments waiting to be checked, shown in the owner's menu
export default function PaymentsBadge() {
  const [n, setN] = useState(0);
  const { pathname } = useLocation();
  useEffect(() => {
    const load = () => api('/orders/payments/pending').then((d) => setN(d.orders.length)).catch(() => {});
    load();
    const t = setInterval(() => document.hidden || load(), 20000);
    return () => clearInterval(t);
  }, [pathname]);
  return n > 0 ? <span className="ml-1.5 rounded-full bg-red-600 px-2 py-0.5 text-xs text-white" aria-label={`${n} waiting`}>{n}</span> : null;
}
