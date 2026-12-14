import { Suspense } from 'react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import Logo from './Logo.jsx';
import { LANGUAGES } from '../lib/lang.js';
import { api } from '../lib/api.js';
import NotificationBell from './NotificationBell.jsx';
import PaymentsBadge from './PaymentsBadge.jsx';

export default function Layout() {
  const { user, logout, refresh } = useAuth();
  const changeLanguage = async (language) => { await api('/auth/language', { method: 'PUT', body: { language } }).catch(() => {}); await refresh(); };
  const { count } = useCart();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const link = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-600' : 'text-ink-700 hover:bg-ink-100'}`;
  const close = () => setOpen(false);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-[1000] border-b border-ink-100 bg-white/90 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3" aria-label="Main navigation">
          <Link to="/" aria-label="KiranaWala home"><Logo /></Link>
          {user && <div className="ml-auto mr-1 md:order-last md:ml-2"><NotificationBell key={user._id} /></div>}
          <button className="rounded-lg p-2 md:hidden" aria-expanded={open} aria-label="Toggle menu" onClick={() => setOpen(!open)}>{open ? '✕' : '☰'}</button>
          <ul className={`${open ? 'flex' : 'hidden'} absolute left-0 right-0 top-full flex-col gap-1 border-b border-ink-100 bg-white p-4 shadow-soft md:static md:flex md:flex-row md:items-center md:border-0 md:p-0 md:shadow-none`} onClick={close}>
            <li><NavLink to="/" end className={link}>Home</NavLink></li>
            {user?.role === 'customer' && <>
              <li><NavLink to="/shops" className={link}>Shops</NavLink></li>
              <li><NavLink to="/orders" className={link}>My orders</NavLink></li>
              <li><NavLink to="/cart" className={link}>🛒 Cart{count > 0 && <span className="ml-1.5 rounded-full bg-brand-500 px-2 py-0.5 text-xs text-white">{count}</span>}</NavLink></li>
            </>}
            {user?.role === 'owner' && <>
              <li><NavLink to="/owner" end className={link}>Orders</NavLink></li>
              <li><NavLink to="/owner/payments" className={link}>💰 Payments<PaymentsBadge /></NavLink></li>
              <li><NavLink to="/owner/products" className={link}>Products</NavLink></li>
              <li><NavLink to="/owner/catalog" className={link}>➕ Add items</NavLink></li>
            </>}
            {user?.role === 'admin' && <li><NavLink to="/admin" className={link}>🛠 Admin dashboard</NavLink></li>}
            {user?.role === 'owner' && <li><NavLink to="/owner/subscription" className={link}>⭐ Subscription</NavLink></li>}
            {user && user.role !== 'admin' && <li><NavLink to="/billbook" className={link}>📒 Bill book</NavLink></li>}
            {user && user.role !== 'admin' && <li><NavLink to="/location" className={link}>📍 {user.role === 'owner' ? 'Shop location' : 'My location'}</NavLink></li>}
            {user && user.role !== 'admin' && (
              <li onClick={(e) => e.stopPropagation()}>
                <select className="rounded-lg border border-ink-100 bg-white px-1 py-1.5 text-sm" aria-label="Language" value={user.language || 'en'} onChange={(e) => changeLanguage(e.target.value)}>
                  {Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </li>
            )}
            {user ? (
              <li className="flex items-center gap-3 md:ml-2 md:border-l md:border-ink-100 md:pl-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700" aria-hidden="true">{user.firstName[0]}</span>
                <span className="text-sm font-medium">{user.firstName}</span>
                <button className="btn-outline px-3 py-1.5" onClick={async () => { await logout(); nav('/login'); }}>Logout</button>
              </li>
            ) : (
              <li className="flex items-center gap-2 md:ml-2">
                <NavLink to="/login" className={link}>Login</NavLink>
                <Link to="/register" className="btn">Register</Link>
              </li>
            )}
          </ul>
        </nav>
      </header>
      {user?.role === 'owner' && ['pending', 'expiring', 'expired', 'unpaid', 'removed'].includes(user.shop?.access?.status) && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-4">
          <Link to="/owner/subscription" className={`alert ${['pending', 'expiring', 'unpaid'].includes(user.shop.access.status) ? 'alert-warn' : 'alert-error'}`}>
            {user.shop.access.status === 'pending' ? 'Your shop is waiting for admin verification — customers cannot see it yet.'
              : user.shop.access.status === 'expiring' ? `Your plan ends ${user.shop.access.daysLeft === 0 ? 'today' : `in ${user.shop.access.daysLeft} day(s)`}. Click to renew.`
              : 'Your shop is offline. Click to see why and renew.'}
          </Link>
        </div>
      )}
      {user?.role === 'owner' && ['draft', 'rejected'].includes(user.shop?.access?.status) && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-4">
          <Link to="/owner/catalog" className="alert alert-warn">
            {user.shop.access.status === 'draft' ? 'Your shop is not live yet. Set prices, then press "Make my shop live".' : `Admin did not approve your shop: ${user.shop.rejectReason || ''}. Fix it and send again.`}
          </Link>
        </div>
      )}
      <main className="flex-1"><Suspense fallback={<p className="p-10 text-center text-ink-500" role="status">Loading…</p>}><Outlet /></Suspense></main>
      <footer className="bg-ink-900 text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-4">
          <div className="md:col-span-2"><Logo className="text-white" /><p className="mt-3 max-w-sm text-sm text-slate-400">KiranaWala connects neighbourhood kirana stores with customers who want fresh groceries and daily essentials at their door.</p></div>
          {!user && <>
            <nav aria-label="Customers"><h2 className="text-sm font-semibold text-white">Customers</h2><ul className="mt-3 space-y-2 text-sm"><li><Link className="hover:text-white" to="/register/customer">Create account</Link></li><li><Link className="hover:text-white" to="/login">Login</Link></li></ul></nav>
            <nav aria-label="Shop owners"><h2 className="text-sm font-semibold text-white">Shop owners</h2><ul className="mt-3 space-y-2 text-sm"><li><Link className="hover:text-white" to="/register/owner">Sell on KiranaWala</Link></li><li><Link className="hover:text-white" to="/login">Owner login</Link></li></ul></nav>
          </>}
        </div>
        <p className="border-t border-white/10 py-5 text-center text-xs text-slate-500">© {new Date().getFullYear()} KiranaWala. All rights reserved.</p>
      </footer>
    </div>
  );
}
