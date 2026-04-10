"use client";

export default function DashboardSkeleton() {
  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6 animate-pulse">
        {/* Header placeholder */}
        <div className="space-y-2 pt-1">
          <div className="h-8 w-64 rounded bg-gray-200" />
          <div className="h-4 w-52 rounded bg-gray-100" />
        </div>

        {/* 4 stat card skeletons */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-4"
            >
              <div className="w-10 h-10 rounded-lg bg-gray-200 shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-3 w-24 rounded bg-gray-200" />
                <div className="h-7 w-12 rounded bg-gray-200" />
              </div>
            </div>
          ))}
        </div>

        {/* Main content: table + pending panel */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <div className="h-4 w-40 rounded bg-gray-200" />
            </div>
            <div className="bg-gray-50 px-5 py-3 flex items-center justify-between gap-4">
              <div className="h-3 w-16 rounded bg-gray-200" />
              <div className="h-3 w-20 rounded bg-gray-200" />
              <div className="h-3 w-24 rounded bg-gray-200" />
              <div className="h-3 w-24 rounded bg-gray-200 hidden md:block" />
              <div className="h-3 w-16 rounded bg-gray-200 hidden lg:block" />
              <div className="h-3 w-14 rounded bg-gray-200" />
            </div>

            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="px-5 py-3 flex items-center justify-between gap-4 border-t border-gray-100"
              >
                <div className="h-4 w-16 rounded bg-gray-200" />
                <div className="h-4 w-20 rounded bg-gray-200" />
                <div className="h-4 w-28 rounded bg-gray-200" />
                <div className="h-4 w-24 rounded bg-gray-100 hidden md:block" />
                <div className="h-4 w-20 rounded bg-gray-100 hidden lg:block" />
                <div className="h-5 w-16 rounded-full bg-gray-200" />
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
              <div className="h-4 w-32 rounded bg-gray-200" />
              <div className="h-5 w-8 rounded-full bg-gray-200" />
            </div>
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="px-5 py-3 flex items-center gap-3 border-t border-gray-100"
              >
                <div className="h-10 w-12 rounded-lg bg-gray-100 shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-32 rounded bg-gray-200" />
                  <div className="h-3 w-24 rounded bg-gray-100" />
                </div>
                <div className="h-5 w-14 rounded-full bg-gray-200" />
              </div>
            ))}
          </div>
        </div>

        {/* Outstanding bills skeleton */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="h-5 w-40 rounded bg-gray-200" />
            <div className="h-3 w-16 rounded bg-gray-100" />
          </div>

          <div className="rounded-xl border border-red-100 bg-red-50 p-4 mb-4 space-y-2">
            <div className="h-3 w-28 rounded bg-red-100" />
            <div className="h-8 w-36 rounded bg-red-200" />
            <div className="h-3 w-20 rounded bg-red-100" />
          </div>

          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="p-3 rounded-xl border border-gray-100 bg-gray-50 flex items-center justify-between gap-3"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-36 rounded bg-gray-200" />
                  <div className="h-3 w-24 rounded bg-gray-100" />
                </div>
                <div className="space-y-1.5 shrink-0">
                  <div className="h-4 w-20 rounded bg-gray-200" />
                  <div className="h-3 w-14 rounded bg-gray-100" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
