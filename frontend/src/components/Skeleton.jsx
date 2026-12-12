export const CardSkeletons = ({ n = 6 }) => (
  <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
    {Array.from({ length: n }).map((_, i) => <li key={i} className="card overflow-hidden"><div className="skeleton h-32 rounded-none" /><div className="space-y-2 p-5"><div className="skeleton h-5 w-2/3" /><div className="skeleton h-4 w-full" /><div className="skeleton h-4 w-1/3" /></div></li>)}
  </ul>
);
export const Empty = ({ icon = '🔍', title, children }) => (
  <div className="card mt-8 px-6 py-14 text-center"><p className="text-5xl" aria-hidden="true">{icon}</p><h2 className="mt-3 text-lg font-bold">{title}</h2><div className="mt-1 text-sm text-ink-500">{children}</div></div>
);
