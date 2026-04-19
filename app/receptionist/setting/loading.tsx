export default function ReceptionistSettingsLoading() {
  return (
    <div className="space-y-4 sm:space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-10 w-48 rounded bg-slate-200" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-200" />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="mb-4 h-6 w-40 rounded bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className={`rounded-lg border border-slate-200 bg-slate-50 p-4 ${
                index === 4 ? "lg:col-span-2" : ""
              }`}
            >
              <div className="h-3 w-20 rounded bg-slate-200" />
              <div className="mt-2 h-5 w-28 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="mb-4 h-6 w-36 rounded bg-slate-200" />
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="h-11 rounded bg-slate-200" />
            <div className="h-11 rounded bg-slate-200" />
          </div>
          <div className="h-11 rounded bg-slate-200" />
          <div className="flex justify-end">
            <div className="h-10 w-28 rounded bg-slate-200" />
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="mb-4 h-6 w-24 rounded bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-11 rounded bg-slate-200" />
          <div className="h-11 rounded bg-slate-200" />
          <div className="h-11 rounded bg-slate-200" />
          <div className="flex items-end justify-end">
            <div className="h-10 w-36 rounded bg-slate-200" />
          </div>
        </div>
      </section>
    </div>
  );
}
