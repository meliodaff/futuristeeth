"use client";

export default function DashboardSkeleton() {
  return (
    <div className="space-y-4 p-6 animate-pulse">

      {/* Page Header */}
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-lg bg-gray-200" />
        <div className="h-4 w-72 rounded-lg bg-gray-100" />
      </div>

      {/* Stats Bar */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[
          "from-teal-100 to-teal-200",
          "from-green-100 to-green-200",
          "from-red-100 to-red-200",
          "from-amber-100 to-amber-200",
        ].map((gradient, i) => (
          <div
            key={i}
            className={`bg-gradient-to-br ${gradient} rounded-lg p-3 flex items-start justify-between`}
          >
            <div className="space-y-2 flex-1">
              <div className="h-3 w-24 rounded bg-white/60" />
              <div className="h-7 w-12 rounded bg-white/60" />
            </div>
            <div className="w-7 h-7 rounded bg-white/40" />
          </div>
        ))}
      </div>

      {/* Tab Panel */}
      <div className="rounded-lg bg-white border border-gray-200 shadow-sm overflow-hidden">

        {/* Tab Navigation */}
        <div className="flex border-b border-gray-200">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3.5 ${
                i === 0 ? "border-b-2 border-teal-300 bg-teal-50" : ""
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
                  <div className="h-3 w-20 rounded bg-gray-100" />
                </div>
                <div className="h-5 w-20 rounded-full bg-gray-200" />
              </div>

              {/* Card rows */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded bg-teal-200" />
                  <div className="h-3 w-24 rounded bg-gray-200" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded bg-amber-200" />
                  <div className="h-3 w-16 rounded bg-gray-200" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded bg-blue-200" />
                  <div className="h-3 w-20 rounded bg-gray-200" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}