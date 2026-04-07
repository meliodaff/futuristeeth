"use client";

export default function DashboardSkeleton() {
  return (
    <div className="space-y-5 p-6 animate-pulse">

      {/* Header placeholder */}
      <div className="space-y-2">
        <div className="h-3 w-48 rounded bg-gray-200" />
        <div className="h-8 w-56 rounded bg-gray-200" />
        <div className="h-3 w-44 rounded bg-gray-100" />
      </div>

      {/* 4 stat card skeletons */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          "bg-gradient-to-br from-blue-200 to-blue-300",
          "bg-gradient-to-br from-amber-200 to-amber-300",
          "bg-gradient-to-br from-green-200 to-green-300",
          "bg-gradient-to-br from-orange-200 to-orange-300",
        ].map((gradient, i) => (
          <div key={i} className={`rounded-xl p-5 ${gradient} flex items-center gap-4 shadow-sm`}>
            <div className="w-8 h-8 rounded-full bg-white/40 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-3 w-20 rounded bg-white/40" />
              <div className="h-7 w-10 rounded bg-white/50" />
            </div>
          </div>
        ))}
      </div>

      {/* Table skeleton */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {/* Table header row */}
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="h-4 w-36 rounded bg-gray-200" />
        </div>
        <div className="bg-gray-50 px-5 py-3 flex gap-6">
          {[16, 24, 20, 20, 14].map((w, i) => (
            <div key={i} className={`h-3 w-${w} rounded bg-gray-200`} />
          ))}
        </div>
        {/* 5 data rows */}
        {[...Array(5)].map((_, i) => (
          <div key={i} className="px-5 py-3 flex gap-6 border-t border-gray-100">
            <div className="h-4 w-16 rounded bg-gray-200 shrink-0" />
            <div className="h-4 w-28 rounded bg-gray-200 shrink-0" />
            <div className="h-4 w-20 rounded bg-gray-100 shrink-0" />
            <div className="h-4 w-20 rounded bg-gray-100 shrink-0 hidden md:block" />
            <div className="h-5 w-16 rounded-full bg-gray-200 shrink-0" />
          </div>
        ))}
      </div>

      {/* Two-column row: list skeleton + search box skeleton */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Pending list skeleton */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
            <div className="h-4 w-32 rounded bg-gray-200" />
            <div className="h-5 w-8 rounded-full bg-gray-200" />
          </div>
          {[...Array(4)].map((_, i) => (
            <div key={i} className="px-5 py-3 flex items-center gap-3 border-t border-gray-100">
              <div className="h-3 w-20 rounded bg-gray-200 shrink-0" />
              <div className="space-y-1.5 flex-1">
                <div className="h-4 w-32 rounded bg-gray-200" />
                <div className="h-3 w-20 rounded bg-gray-100" />
              </div>
            </div>
          ))}
        </div>

        {/* Search box skeleton */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
          <div className="h-4 w-36 rounded bg-gray-200 mb-3" />
          <div className="h-10 w-full rounded-lg bg-gray-100" />
        </div>
      </div>

      {/* Bills list skeleton */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {/* Summary card */}
        <div className="px-5 py-4 border-b border-gray-100 space-y-1.5">
          <div className="h-4 w-36 rounded bg-gray-200" />
          <div className="h-3 w-28 rounded bg-gray-100" />
        </div>
        {/* 3 bill rows */}
        {[...Array(3)].map((_, i) => (
          <div key={i} className="px-5 py-3 flex items-center justify-between gap-3 border-t border-gray-100">
            <div className="space-y-1.5 flex-1">
              <div className="h-4 w-32 rounded bg-gray-200" />
              <div className="h-3 w-20 rounded bg-gray-100" />
            </div>
            <div className="space-y-1.5 text-right shrink-0">
              <div className="h-5 w-14 rounded-full bg-gray-200 ml-auto" />
              <div className="h-3 w-24 rounded bg-gray-100" />
              <div className="h-4 w-16 rounded bg-gray-200" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
