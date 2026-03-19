function HeaderSkeleton() {
  return (
    <div className="space-y-2 animate-pulse">
      <div className="h-4 w-40 rounded bg-slate-200" />
      <div className="h-10 w-80 max-w-full rounded bg-slate-200" />
      <div className="h-4 w-56 rounded bg-slate-200" />
    </div>
  );
}

function TabsSkeleton() {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm animate-pulse">
      <div className="border-b border-slate-200 px-3 sm:px-5 py-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          {Array.from({ length: 7 }).map((_, index) => (
            <div key={index} className="h-8 w-28 rounded-md bg-slate-200" />
          ))}
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-4">
        <div className="h-6 w-44 rounded bg-slate-200" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 10 }).map((_, index) => (
            <div
              key={index}
              className="rounded-lg border border-slate-200 bg-white p-4"
            >
              <div className="h-3 w-24 rounded bg-slate-200" />
              <div className="mt-3 h-4 w-36 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function PatientProfileLoading() {
  return (
    <div className="space-y-4 sm:space-y-6">
      <HeaderSkeleton />
      <TabsSkeleton />
    </div>
  );
}
