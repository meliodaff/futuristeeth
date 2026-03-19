function Shimmer({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse bg-gray-200 rounded-md ${className ?? ""}`}
    />
  );
}

function StatusLegendSkeleton() {
  return (
    <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 shadow-sm"
        >
          <Shimmer className="w-2 h-2 rounded-full" />
          <Shimmer className="w-20 h-3" />
        </div>
      ))}
    </div>
  );
}

function CalendarSkeleton() {
  return (
    <div className="w-full 2xl:flex-1 bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-3 sm:px-5 pt-3 sm:pt-4 pb-2 sm:pb-3 border-b border-gray-100">
        <Shimmer className="w-10 h-7" />
        <Shimmer className="w-12 h-7" />
        <Shimmer className="w-14 h-7" />
      </div>
      <div className="p-2 sm:p-4">
        {/* Nav + title */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex gap-2">
            <Shimmer className="w-7 h-7 rounded-md" />
            <Shimmer className="w-7 h-7 rounded-md" />
          </div>
          <Shimmer className="w-32 h-5" />
          <div className="w-14" />
        </div>
        {/* Day headers */}
        <div className="grid grid-cols-7 gap-1 mb-2">
          {[...Array(7)].map((_, i) => (
            <Shimmer key={i} className="h-5 w-full" />
          ))}
        </div>
        {/* Calendar grid 5 rows */}
        <div className="space-y-1">
          {[...Array(5)].map((_, row) => (
            <div key={row} className="grid grid-cols-7 gap-1">
              {[...Array(7)].map((_, col) => (
                <div
                  key={col}
                  className="border border-gray-100 rounded-md p-1 min-h-[72px] sm:min-h-[90px] flex flex-col gap-1"
                >
                  <Shimmer className="w-5 h-3 self-end" />
                  {(row * 7 + col) % 3 === 0 && (
                    <Shimmer className="h-4 w-full rounded-sm" />
                  )}
                  {(row * 7 + col) % 5 === 0 && (
                    <Shimmer className="h-4 w-3/4 rounded-sm" />
                  )}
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
    <div className="w-full 2xl:w-72 2xl:flex-shrink-0 flex flex-col gap-3">
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden flex-1">
        <div className="px-4 py-3 border-b border-gray-100">
          <Shimmer className="w-24 h-4" />
        </div>
        {/* Mobile strip */}
        <div className="flex sm:hidden gap-3 p-3 overflow-x-auto">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex-shrink-0 w-44 border border-gray-200 rounded-xl p-3 space-y-2"
            >
              <Shimmer className="w-16 h-4 rounded-full" />
              <Shimmer className="w-full h-4" />
              <Shimmer className="w-2/3 h-3" />
            </div>
          ))}
        </div>
        {/* Tablet grid */}
        <div className="hidden sm:grid 2xl:hidden grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 p-4">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="border border-gray-200 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <Shimmer className="w-16 h-4 rounded-full" />
                <Shimmer className="w-10 h-3" />
              </div>
              <Shimmer className="w-full h-4" />
              <Shimmer className="w-2/3 h-3" />
              <Shimmer className="w-3/4 h-3" />
            </div>
          ))}
        </div>
        {/* Desktop list */}
        <ul className="hidden 2xl:block divide-y divide-gray-100">
          {[1, 2, 3, 4, 5].map((i) => (
            <li key={i} className="px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 space-y-1.5">
                  <Shimmer className="w-32 h-4" />
                  <Shimmer className="w-40 h-3" />
                  <Shimmer className="w-20 h-3" />
                </div>
                <Shimmer className="w-16 h-5 rounded-full flex-shrink-0" />
              </div>
            </li>
          ))}
        </ul>
      </div>
      <Shimmer className="w-full h-10 rounded-xl" />
    </div>
  );
}

export default function AppointmentsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <div className="space-y-2">
          <Shimmer className="w-48 h-8" />
          <Shimmer className="w-56 h-4" />
        </div>
        <StatusLegendSkeleton />
      </div>
      <div className="flex flex-col 2xl:flex-row gap-4 2xl:gap-6">
        <CalendarSkeleton />
        <SidebarSkeleton />
      </div>
    </div>
  );
}
