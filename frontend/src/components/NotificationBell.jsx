import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';

function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.frequency.value = 880; g.gain.value = 0.08;
    o.start(); o.stop(ctx.currentTime + 0.25); o.onended = () => ctx.close();
  } catch { /* sound is optional */ }
}

export default function NotificationBell() {
  const nav = useNavigate();
  const [data, setData] = useState({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const lastSeen = useRef(null); // time of newest notification already known

  const load = useCallback(async () => {
    try {
      const d = await api('/notifications');
      setData(d);
      const newest = d.items[0];
      const time = newest ? Date.parse(newest.createdAt) : 0;
      if (lastSeen.current !== null && time > lastSeen.current && !newest.read) {
        setToast(newest); beep();
        if ('Notification' in window && Notification.permission === 'granted') new Notification(newest.title, { body: newest.body });
      }
      lastSeen.current = Math.max(time, lastSeen.current || 0);
    } catch { /* try again on next poll */ }
  }, []);
  useEffect(() => { load(); const t = setInterval(() => document.hidden || load(), 15000); return () => clearInterval(t); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 10000); return () => clearTimeout(t); }, [toast]);

  const openItem = async (n) => {
    setOpen(false); setToast(null);
    await api(`/notifications/${n._id}/read`, { method: 'PATCH' }).catch(() => {});
    load();
    if (n.link) nav(n.link);
    else if (n.order) nav(`/orders/${n.order}`);
  };
  const toggle = () => {
    setOpen(!open);
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  };

  return (
    <div className="relative">
      <button type="button" onClick={toggle} className="relative rounded-lg p-2 text-xl hover:bg-ink-100" aria-label={`Notifications, ${data.unread} unread`} aria-expanded={open}>
        🔔
        {data.unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs font-bold leading-5 text-white">{data.unread}</span>}
      </button>
      {open && (
        <div className="fixed left-2 right-2 top-16 z-[1100] max-h-[70vh] overflow-auto rounded-2xl border border-ink-100 bg-white shadow-lift sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-96">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <h2 className="font-bold">Notifications</h2>
            {data.unread > 0 && <button type="button" className="text-xs font-semibold text-brand-600" onClick={async () => { await api('/notifications/read-all', { method: 'PATCH' }); load(); }}>Mark all read</button>}
          </div>
          {data.items.length === 0 ? <p className="p-6 text-center text-sm text-ink-500">No notifications yet.</p> : (
            <ul>
              {data.items.map((n) => (
                <li key={n._id} className="border-b border-ink-100 last:border-0">
                  <button type="button" onClick={() => openItem(n)} className={`block w-full px-4 py-3 text-left hover:bg-ink-50 ${n.read ? '' : 'bg-brand-50'}`}>
                    <span className="block text-sm font-semibold">{n.title}</span>
                    <span className="block text-xs text-ink-500">{n.body}</span>
                    <time dateTime={n.createdAt} className="mt-1 block text-[11px] text-ink-500">{new Date(n.createdAt).toLocaleString('en-IN')}</time>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {toast && (
        <div role="alert" className="pop fixed bottom-4 left-4 right-4 z-[3000] rounded-2xl border border-l-4 border-brand-200 border-l-brand-500 bg-gradient-to-r from-brand-50 to-white p-4 shadow-lift sm:left-auto sm:w-96">
          <div className="flex items-start gap-3">
            <button type="button" onClick={() => openItem(toast)} className="flex-1 text-left">
              <span className="block font-bold">🔔 {toast.title}</span>
              <span className="block text-sm text-ink-500">{toast.body}</span>
              <span className="mt-1 block text-xs font-semibold text-brand-600">Click to view →</span>
            </button>
            <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">✕</button>
          </div>
        </div>
      )}
    </div>
  );
}
