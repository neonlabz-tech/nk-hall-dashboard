export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-slate-200/80 bg-white p-5"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-3 h-7 w-32 rounded bg-slate-200" />
            <div className="mt-2 h-2.5 w-20 rounded bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="h-80 rounded-2xl border border-slate-200/80 bg-white p-6">
        <div className="h-4 w-48 rounded bg-slate-200" />
        <div className="mt-6 h-56 rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}
