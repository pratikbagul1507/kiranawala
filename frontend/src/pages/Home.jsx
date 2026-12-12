import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const STATES = ['Delhi', 'Maharashtra', 'Karnataka', 'Tamil Nadu', 'West Bengal', 'Gujarat', 'Rajasthan', 'Uttar Pradesh', 'Telangana', 'Kerala', 'Punjab', 'Madhya Pradesh', 'Bihar', 'Odisha', 'Assam', 'Himachal Pradesh'];
const CATS = [['🌾', 'Atta, Rice & Dal'], ['🛢️', 'Oil & Ghee'], ['🧂', 'Masala & Salt'], ['🍵', 'Tea & Sugar'], ['🥛', 'Dairy'], ['🍪', 'Snacks'], ['🧼', 'Household'], ['🧴', 'Personal Care']];
const steps = [
  ['📍', 'Set your location', 'Pin your home on the map so we can show the shops closest to you.'],
  ['🏪', 'Pick a kirana store', 'Search by area or city and browse the full product list of any shop.'],
  ['💳', 'Pay your way', 'PhonePe QR, Google Pay QR or simple cash on delivery.'],
  ['🛵', 'Track delivery', 'Follow your order from packed to delivered in real time.'],
];
const features = [
  ['🗺️', 'Hyperlocal', 'Shops sorted by distance from your door.'],
  ['🔒', 'Secure sessions', 'Protected login with encrypted passwords.'],
  ['⚡', 'Fast ordering', 'One cart, one shop, checkout in a minute.'],
  ['📦', 'Live tracking', 'Know exactly where your parcel is.'],
];

export default function Home() {
  const { user } = useAuth();
  const cta = user ? (user.role === 'admin' ? '/admin' : user.role === 'owner' ? '/owner' : '/shops') : '/register/customer';
  return (
    <>
      <Seo
        title="Order groceries from nearby kirana stores across India"
        description="KiranaWala lets you order groceries, dairy, atta, dal, oil and daily essentials from local kirana stores near you. Pay by PhonePe, Google Pay or cash on delivery. Shop owners can list their store for free."
        jsonLd={{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'KiranaWala', description: 'Marketplace for local kirana stores in India', inLanguage: 'en-IN' }}
      />

      <section className="relative overflow-hidden bg-white" aria-labelledby="hero-title">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-100 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 h-72 w-72 rounded-full bg-orange-100 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="eyebrow">Local kirana · Online</p>
            <h1 id="hero-title" className="mt-3 text-4xl font-extrabold leading-[1.1] sm:text-5xl lg:text-6xl">Your neighbourhood store, <span className="text-brand-500">at your doorstep.</span></h1>
            <p className="mt-5 max-w-lg text-lg text-ink-500">Order atta, dal, oil, dairy and everyday essentials from trusted kirana shops near you — and track every order.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={cta} className="btn px-6 py-3 text-base">{user ? (user.role !== 'customer' ? 'Open dashboard' : 'Browse shops') : 'Start shopping'}</Link>
              {!user && <Link to="/register/owner" className="btn-outline px-6 py-3 text-base">List your shop</Link>}
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-500">
              <li>✓ No delivery app fees to join</li><li>✓ Pay online or on delivery</li><li>✓ Free for shop owners</li>
            </ul>
          </div>
          <figure className="relative mx-auto w-full max-w-md" aria-label="Sample order card">
            <div className="card p-5 shadow-lift">
              <div className="flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-2xl">🏪</span><div><p className="font-bold">Sharma Kirana Store</p><p className="text-xs text-ink-500">Chandni Chowk, Delhi · 1.2 km</p></div><span className="chip ml-auto bg-green-100 text-green-700">Open</span></div>
              <ul className="mt-4 divide-y divide-ink-100 text-sm">
                {[['Aashirvaad Atta 5 kg', '₹265'], ['Amul Butter 100 g', '₹62'], ['Tata Salt 1 kg', '₹28']].map(([n, p]) => <li key={n} className="flex justify-between py-2.5"><span>{n}</span><span className="font-semibold">{p}</span></li>)}
              </ul>
              <div className="mt-3 flex items-center justify-between rounded-xl bg-ink-50 p-3 text-sm"><span className="text-ink-500">Out for delivery</span><span className="chip bg-yellow-100 text-yellow-800">🛵 On the way</span></div>
            </div>
            <figcaption className="mt-2 text-center text-xs text-ink-500">Illustrative example</figcaption>
          </figure>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16" aria-labelledby="cat-title">
        <p className="eyebrow text-center">Shop by category</p>
        <h2 id="cat-title" className="mt-2 text-center text-3xl font-extrabold">Everything your kitchen needs</h2>
        <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {CATS.map(([i, n]) => <li key={n} className="card p-5 text-center transition hover:-translate-y-0.5 hover:shadow-lift"><span className="text-4xl" aria-hidden="true">{i}</span><p className="mt-2 text-sm font-semibold">{n}</p></li>)}
        </ul>
      </section>

      <section className="bg-white py-16" aria-labelledby="how-title">
        <div className="mx-auto max-w-6xl px-4">
          <p className="eyebrow text-center">Simple process</p>
          <h2 id="how-title" className="mt-2 text-center text-3xl font-extrabold">How KiranaWala works</h2>
          <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([icon, t, d], i) => (
              <li key={t} className="relative rounded-2xl border border-ink-100 bg-ink-50 p-6">
                <span className="absolute right-4 top-4 text-4xl font-extrabold text-ink-100">0{i + 1}</span>
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-2xl shadow-sm" aria-hidden="true">{icon}</span>
                <h3 className="mt-4 font-bold">{t}</h3><p className="mt-1 text-sm text-ink-500">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {!user && (
        <section className="mx-auto max-w-6xl px-4 py-16" aria-labelledby="who-title">
          <h2 id="who-title" className="sr-only">Join as a customer or shop owner</h2>
          <div className="grid gap-6 md:grid-cols-2">
            <article className="rounded-3xl bg-gradient-to-br from-brand-500 to-orange-400 p-8 text-white shadow-lift">
              <p className="text-sm font-bold uppercase tracking-widest text-white/80">For customers</p>
              <h3 className="mt-2 text-2xl font-extrabold">Groceries from shops you already trust</h3>
              <ul className="mt-4 space-y-1.5 text-sm text-white/90"><li>✓ Search shops and filter by state or city</li><li>✓ Pay with PhonePe, Google Pay or cash</li><li>✓ Track every order</li></ul>
              <Link to="/register/customer" className="mt-6 inline-flex rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-brand-600 shadow hover:bg-brand-50">Register as customer</Link>
            </article>
            <article className="rounded-3xl bg-ink-900 p-8 text-white shadow-lift">
              <p className="text-sm font-bold uppercase tracking-widest text-brand-500">For shop owners</p>
              <h3 className="mt-2 text-2xl font-extrabold">Take your kirana store online in minutes</h3>
              <ul className="mt-4 space-y-1.5 text-sm text-slate-300"><li>✓ Put your shop on the map</li><li>✓ List products with price &amp; photo</li><li>✓ Accept payments on your own QR</li></ul>
              <Link to="/register/owner" className="btn mt-6">Register your shop</Link>
            </article>
          </div>
        </section>
      )}

      <section className="bg-white py-16" aria-labelledby="feat-title">
        <div className="mx-auto max-w-6xl px-4">
          <h2 id="feat-title" className="text-center text-3xl font-extrabold">Built for local commerce</h2>
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(([i, t, d]) => <li key={t} className="text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-2xl" aria-hidden="true">{i}</span><h3 className="mt-3 font-bold">{t}</h3><p className="mt-1 text-sm text-ink-500">{d}</p></li>)}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16" aria-labelledby="states-title">
        <h2 id="states-title" className="text-center text-3xl font-extrabold">Stores across India</h2>
        <ul className="mt-8 flex flex-wrap justify-center gap-2">
          {STATES.map((s) => <li key={s} className="rounded-full border border-ink-100 bg-white px-4 py-1.5 text-sm font-medium text-ink-700 shadow-sm">{s}</li>)}
        </ul>
      </section>
    </>
  );
}
