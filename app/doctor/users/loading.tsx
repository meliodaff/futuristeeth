export default function LoadingUsersPage() {
  return (
    <div className="space-y-4 sm:space-y-6 animate-pulse">
      <div>
        <div className="h-9 w-32 rounded bg-slate-200" />
        <div className="mt-2 h-4 w-72 rounded bg-slate-200" />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="h-6 w-40 rounded bg-slate-200" />
            <div className="mt-2 h-4 w-80 rounded bg-slate-200" />
          </div>
          <div className="h-10 w-36 rounded bg-slate-200" />
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-6">
          <div className="h-5 w-28 rounded bg-slate-200" />
          <div className="mt-2 h-4 w-72 rounded bg-slate-200" />
        </div>

        <div className="p-4 sm:p-6 space-y-3">
          <div className="rounded-lg border border-gray-300 bg-white p-3">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
              <div className="h-10 rounded bg-slate-200" />
              <div className="h-10 rounded bg-slate-200" />
              <div className="h-10 rounded bg-slate-200" />
              <div className="h-10 rounded bg-slate-200" />
            </div>
          </div>

          <div className="rounded-lg border border-gray-300 bg-white overflow-hidden shadow-sm">
            <div className="h-10 border-b border-gray-300 bg-slate-100" />
            <div className="space-y-2 p-3">
              <div className="h-12 rounded bg-slate-100" />
              <div className="h-12 rounded bg-slate-100" />
              <div className="h-12 rounded bg-slate-100" />
              <div className="h-12 rounded bg-slate-100" />
              <div className="h-12 rounded bg-slate-100" />
            </div>
          </div>

          <div className="rounded-lg border border-gray-300 bg-white p-3 flex items-center justify-between gap-2">
            <div className="h-4 w-48 rounded bg-slate-200" />
            <div className="h-8 w-56 rounded bg-slate-200" />
          </div>
        </div>
      </section>
    </div>
  );
}
