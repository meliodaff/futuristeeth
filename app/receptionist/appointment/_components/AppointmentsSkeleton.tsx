function Shimmer({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-200 ${className || ""}`}
    />
  );
}

function CalendarSkeleton() {
  return (
    <div className="w-full rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-3 sm:px-5 sm:py-4">
        <Shimmer className="h-7 w-10" />
        <Shimmer className="h-7 w-12" />
        <Shimmer className="h-7 w-14" />
      </div>

      <div className="p-2 sm:p-4">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex gap-2">
            <Shimmer className="h-7 w-7" />
            <Shimmer className="h-7 w-7" />
          </div>
          <Shimmer className="h-5 w-32" />
          <div className="w-14" />
        </div>

        <div className="mb-2 grid grid-cols-7 gap-1">
          {Array.from({ length: 7 }).map((_, i) => (
            <Shimmer key={i} className="h-5 w-full" />
          ))}
        </div>

        <div className="space-y-1">
          {Array.from({ length: 5 }).map((_, row) => (
            <div key={row} className="grid grid-cols-7 gap-1">
              {Array.from({ length: 7 }).map((__, col) => (
                <div
                  key={col}
                  className="min-h-[72px] sm:min-h-[90px] rounded-md border border-gray-100 bg-gray-50 p-1"
                >
                  <Shimmer className="ml-auto mb-1 h-3 w-5" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SidebarSkeleton() {
  return (
    <div className="w-full 2xl:w-72 2xl:flex-shrink-0">
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-gray-100 px-4 py-3">
          <Shimmer className="h-4 w-28" />
        </div>

        <div className="hidden p-4 sm:grid 2xl:hidden grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-gray-200 p-3 space-y-2"
            >
              <Shimmer className="h-4 w-16 rounded-full" />
              <Shimmer className="h-4 w-full" />
              <Shimmer className="h-3 w-2/3" />
            </div>
          ))}
        </div>

        <ul className="hidden 2xl:block divide-y divide-gray-100">
          {Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className="px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5 flex-1">
                  <Shimmer className="h-4 w-32" />
                  <Shimmer className="h-3 w-44" />
                </div>
                <Shimmer className="h-5 w-16 rounded-full" />
              </div>
            </li>
          ))}
        </ul>

        <div className="sm:hidden p-3 space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-gray-200 p-3 space-y-2"
            >
              <Shimmer className="h-4 w-24" />
              <Shimmer className="h-3 w-3/4" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AppointmentsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Shimmer className="h-8 w-48" />
        <Shimmer className="h-4 w-64" />
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        <Shimmer className="h-9 w-24 rounded-t-md rounded-b-none" />
        <Shimmer className="h-9 w-40 rounded-t-md rounded-b-none" />
      </div>

      <div className="flex flex-col 2xl:flex-row gap-4 2xl:gap-6">
        <CalendarSkeleton />
        <SidebarSkeleton />
      </div>
    </div>
  );
}
