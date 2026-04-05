"use client";

export default function DashboardSkeleton() {
  return (
    <div className="space-y-5 p-6 animate-pulse">

      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-2 flex-1">
          <div className="h-3 w-32 rounded bg-gray-200" />
          <div className="h-8 w-48 rounded bg-gray-200 mt-2" />
          <div className="h-3 w-40 rounded bg-gray-100 mt-2" />
        </div>
        <div className="hidden sm:block h-9 w-40 rounded-xl bg-gray-200" />
      </div>

      {/* Stats Bar - Overall Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex items-center justify-between"
          >
            <div className="flex-1 space-y-2">
              <div className="h-3 w-28 rounded bg-gray-200" />
              <div className="h-6 w-16 rounded bg-gray-200 mt-1" />
            </div>
            <div className="w-10 h-10 rounded-xl bg-gray-100" />
          </div>
        ))}
      </div>

      {/* Stats Bar - This Month Summary */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
          <div className="space-y-1.5">
            <div className="h-4 w-40 rounded bg-gray-200" />
            <div className="h-3 w-32 rounded bg-gray-100" />
          </div>
          <div className="h-6 w-20 rounded-full bg-gray-200" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-gray-100">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="px-5 py-4 space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-gray-200" />
                <div className="h-3 w-16 rounded bg-gray-200" />
              </div>
              <div className="h-6 w-12 rounded bg-gray-200" />
              <div className="h-3 w-10 rounded bg-gray-100" />
            </div>
          ))}
        </div>
      </div>

      {/* Tab Panel */}
      <div className="rounded-xl bg-white border border-gray-200 shadow-sm overflow-hidden">

        {/* Tab Navigation */}
        <div className="flex border-b border-gray-100">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className={`flex flex-1 items-center justify-center gap-2 px-4 py-3.5 ${
                i === 0 ? "border-b-2 border-gray-900 bg-gray-50" : ""
              }`}
            >
              <div className="w-4 h-4 rounded bg-gray-200" />
              <div className="hidden sm:block h-3 w-16 rounded bg-gray-200" />
            </div>
          ))}
        </div>

        {/* Cards Grid */}
        <div className="p-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="rounded-lg border border-gray-100 bg-white p-4 space-y-3 shadow-sm"
            >
              {/* Card header */}
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-32 rounded bg-gray-200" />
                  <div className="h-3 w-24 rounded bg-gray-100" />
                </div>
                <div className="h-5 w-16 rounded-full bg-gray-200" />
              </div>

              {/* Card content */}
              <div className="space-y-2">
                <div className="h-3 w-full rounded bg-gray-100" />
                <div className="h-3 w-3/4 rounded bg-gray-100" />
              </div>

              {/* Card footer */}
              <div className="pt-2 border-t border-gray-100 flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-gray-200" />
                <div className="h-3 w-24 rounded bg-gray-100" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}