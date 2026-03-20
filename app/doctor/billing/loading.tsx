export default function BillingLoading() {
  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header Skeleton */}
      <div>
        <div className="h-10 bg-gray-200 rounded-lg w-32 mb-2 animate-pulse" />
        <div className="h-5 bg-gray-200 rounded-lg w-96 animate-pulse" />
      </div>

      {/* Action Cards Skeleton */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-gray-300 bg-white p-5 py-10 shadow-sm"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="bg-gray-200 rounded-xl p-3 w-16 h-16 animate-pulse" />
              <div className="bg-gray-200 rounded-full px-3 py-1 w-24 h-7 animate-pulse" />
            </div>
            <div className="h-6 bg-gray-200 rounded-lg w-28 mb-2 animate-pulse" />
            <div className="h-4 bg-gray-200 rounded-lg w-40 mb-4 animate-pulse" />
            <div className="pt-4 border-t border-gray-300">
              <div className="h-4 bg-gray-200 rounded-lg w-20 mb-2 animate-pulse" />
              <div className="h-7 bg-gray-200 rounded-lg w-32 animate-pulse" />
            </div>
          </div>
        ))}
      </div>

      {/* Billing Snapshot Skeleton */}
      <div className="space-y-3">
        <div>
          <div className="h-5 w-36 bg-gray-200 rounded-lg animate-pulse" />
          <div className="mt-2 h-4 w-64 bg-gray-200 rounded-lg animate-pulse" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="h-4 w-28 bg-gray-200 rounded-lg animate-pulse" />
              <div className="mt-3 h-8 w-32 bg-gray-200 rounded-lg animate-pulse" />
              <div className="mt-2 h-4 w-40 bg-gray-200 rounded-lg animate-pulse" />
            </div>
          ))}
        </div>
      </div>

      {/* Records Table Skeleton */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-220">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <th key={i} className="px-4 py-3 text-left">
                    <div className="h-4 bg-gray-200 rounded-lg animate-pulse" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5].map((row) => (
                <tr key={row} className="border-b border-slate-100 last:border-b-0">
                  {[1, 2, 3, 4, 5, 6, 7].map((col) => (
                    <td key={col} className="px-4 py-3">
                      <div className="h-4 bg-gray-200 rounded-lg animate-pulse" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
