export default function InvoicesLoading() {
  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header Skeleton */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 bg-gray-200 rounded-lg animate-pulse" />
            <div className="h-10 bg-gray-200 rounded-lg w-48 animate-pulse" />
          </div>
          <div className="h-5 bg-gray-200 rounded-lg w-96 ml-11 animate-pulse" />
        </div>
      </div>

      {/* Filters Skeleton */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="h-20 bg-gray-200 rounded-lg animate-pulse" />
        <div className="h-20 bg-gray-200 rounded-lg animate-pulse" />
        <div className="h-20 bg-gray-200 rounded-lg animate-pulse" />
      </div>

      {/* Filters Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="h-10 bg-gray-200 rounded-lg animate-pulse" />
        <div className="h-10 bg-gray-200 rounded-lg animate-pulse" />
        <div className="h-10 bg-gray-200 rounded-lg animate-pulse" />
      </div>

      {/* Table Skeleton */}
      <div className="rounded-lg border border-gray-300 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          {/* Table Header */}
          <div className="bg-gray-50 border-b border-gray-300 px-6 py-3 grid grid-cols-9 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
              <div
                key={i}
                className="h-4 bg-gray-200 rounded-lg animate-pulse"
              />
            ))}
          </div>

          {/* Table Rows */}
          {[1, 2, 3, 4, 5, 6, 7, 8].map((row) => (
            <div
              key={row}
              className="border-b border-gray-300 px-6 py-4 grid grid-cols-9 gap-4 hover:bg-gray-50"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((col) => (
                <div
                  key={col}
                  className="h-4 bg-gray-200 rounded-lg animate-pulse"
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Results Count Skeleton */}
      <div className="h-4 bg-gray-200 rounded-lg w-32 animate-pulse" />
    </div>
  );
}
