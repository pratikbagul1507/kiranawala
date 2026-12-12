export default function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 text-xl font-extrabold tracking-tight ${className}`}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg text-white shadow-sm" aria-hidden="true">🏪</span>
      <span>Kirana<span className="text-brand-500">Wala</span></span>
    </span>
  );
}
