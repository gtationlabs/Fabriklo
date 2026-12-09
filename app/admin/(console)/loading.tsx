/** Skeleton shown instantly while an admin page loads its data. */
export default function ConsoleLoading() {
  return (
    <div aria-busy="true" className="space-y-6" data-testid="admin-loading">
      <div className="space-y-2">
        <div className="admin-skeleton h-8 w-56 rounded-lg" />
        <div className="admin-skeleton h-4 w-80 rounded" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border border-line bg-white p-5">
            <div className="admin-skeleton h-3 w-20 rounded" />
            <div className="admin-skeleton mt-4 h-7 w-28 rounded" />
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="border-b border-line bg-cream/60 px-5 py-4"><div className="admin-skeleton h-3 w-40 rounded" /></div>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-6 border-b border-line px-5 py-4 last:border-0">
            <div className="admin-skeleton size-9 rounded-lg" />
            <div className="admin-skeleton h-3 flex-1 rounded" />
            <div className="admin-skeleton h-3 w-24 rounded" />
            <div className="admin-skeleton h-5 w-16 rounded-full" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
