import Logo from './Logo.jsx';

// Split-panel layout used by login & registration pages
export default function AuthShell({ title, subtitle, children, wide = false, points }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-14">
      <aside className="hidden rounded-3xl bg-gradient-to-br from-ink-900 to-slate-800 p-10 text-white lg:flex lg:flex-col lg:justify-between" aria-label="Why KiranaWala">
        <Logo className="text-white" />
        <div>
          <h2 className="text-3xl font-extrabold leading-tight">Local shops. <span className="text-brand-500">Delivered.</span></h2>
          <ul className="mt-6 space-y-3 text-sm text-slate-300">
            {(points || ['Discover kirana stores near you', 'Pay by PhonePe, Google Pay or cash', 'Track every order live']).map((p) => <li key={p} className="flex gap-2"><span className="text-brand-500">✓</span>{p}</li>)}
          </ul>
        </div>
        <p className="text-xs text-slate-400">Supporting neighbourhood kirana stores across India.</p>
      </aside>
      <section className={wide ? '' : 'mx-auto w-full max-w-md lg:max-w-none'} aria-labelledby="auth-title">
        <h1 id="auth-title" className="text-3xl font-extrabold">{title}</h1>
        {subtitle && <p className="mt-1 text-ink-500">{subtitle}</p>}
        {children}
      </section>
    </div>
  );
}
