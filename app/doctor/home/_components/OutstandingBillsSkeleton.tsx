export default function OutstandingBillsSkeleton() {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
        <div className="h-3 w-16 animate-pulse rounded bg-slate-100" />
      </div>

      <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3">
        <div className="h-3 w-28 animate-pulse rounded bg-red-200" />
        <div className="mt-2 h-7 w-36 animate-pulse rounded bg-red-100" />
      </div>

      <div className="space-y-2">
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="rounded border border-gray-200 bg-gray-50 p-2"
          >
            <div className="h-3 w-36 animate-pulse rounded bg-slate-200" />
            <div className="mt-2 h-3 w-24 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
