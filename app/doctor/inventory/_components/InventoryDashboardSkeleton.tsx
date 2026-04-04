function HeaderSkeleton() {
  return (
    <div>
      <div className="h-10 w-72 animate-pulse rounded bg-slate-200" />
      <div className="mt-2 h-5 w-[32rem] max-w-full animate-pulse rounded bg-slate-200" />
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="rounded-lg border border-slate-200 bg-white p-3 animate-pulse"
        >
          <div className="h-3 w-20 rounded bg-slate-200" />
          <div className="mt-2 h-6 w-12 rounded bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

function TabsSkeleton() {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-9 w-32 animate-pulse rounded-md bg-slate-200"
          />
        ))}
      </div>
    </div>
  );
}

function FiltersAndTableSkeleton() {
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-start">
          <div className="h-10 w-full animate-pulse rounded-md bg-slate-200 sm:w-80" />
          <div className="h-10 w-full animate-pulse rounded-md bg-slate-200 sm:w-48" />
          <div className="h-10 w-full animate-pulse rounded-md bg-slate-200 sm:w-48" />
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-180">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                {Array.from({ length: 7 }).map((_, index) => (
                  <th key={index} className="px-4 py-3 text-left">
                    <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 6 }).map((_, rowIndex) => (
                <tr
                  key={rowIndex}
                  className="border-b border-slate-100 last:border-b-0"
                >
                  {Array.from({ length: 7 }).map((_, cellIndex) => (
                    <td key={cellIndex} className="px-4 py-3">
                      <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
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

export default function InventoryDashboardSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-6">
      <HeaderSkeleton />
      <StatsSkeleton />
      <TabsSkeleton />
      <FiltersAndTableSkeleton />
    </div>
  );
}
