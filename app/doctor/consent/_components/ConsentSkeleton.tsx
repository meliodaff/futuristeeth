export default function ConsentSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-6 animate-pulse">
      <div>
        <div className="h-9 w-64 rounded bg-slate-200" />
        <div className="mt-2 h-4 w-80 max-w-full rounded bg-slate-100" />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="h-6 w-44 rounded bg-slate-200" />
        <div className="mt-2 h-4 w-72 rounded bg-slate-100" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="h-10 rounded bg-slate-100" />
          <div className="h-10 rounded bg-slate-100" />
          <div className="h-24 rounded bg-slate-100 sm:col-span-2" />
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="h-6 w-36 rounded bg-slate-200" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="rounded-lg border border-slate-200 p-4 space-y-3"
            >
              <div className="h-5 w-48 rounded bg-slate-100" />
              <div className="h-4 w-full rounded bg-slate-100" />
              <div className="h-4 w-2/3 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
