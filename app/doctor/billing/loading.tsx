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
            className="rounded-xl border border-gray-300 bg-white p-5 shadow-sm"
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

      {/* Summary Cards Skeleton */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-lg border border-gray-300 bg-white p-4"
          >
            <div className="h-4 bg-gray-200 rounded-lg w-24 mb-2 animate-pulse" />
            <div className="h-7 bg-gray-200 rounded-lg w-32 animate-pulse" />
          </div>
        ))}
      </div>

      {/* Table Skeleton */}
      <div className="rounded-lg border border-gray-300 bg-white p-4">
        <div className="space-y-3">
          {/* Table Header */}
          <div className="grid grid-cols-5 gap-4 pb-3 border-b border-gray-300">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-4 bg-gray-200 rounded-lg animate-pulse"
              />
            ))}
          </div>

          {/* Table Rows */}
          {[1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="grid grid-cols-5 gap-4 py-3">
              {[1, 2, 3, 4, 5].map((col) => (
                <div
                  key={col}
                  className="h-4 bg-gray-200 rounded-lg animate-pulse"
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
