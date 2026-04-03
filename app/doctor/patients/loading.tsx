function PatientsTableSkeleton() {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-180">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {Array.from({ length: 5 }).map((_, index) => (
                <th key={index} className="px-4 py-3 text-left">
                  <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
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
                {Array.from({ length: 5 }).map((_, cellIndex) => (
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
  );
}

export default function PatientsLoading() {
  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <div className="h-10 w-64 animate-pulse rounded bg-slate-200" />
        <div className="mt-2 h-5 w-80 max-w-full animate-pulse rounded bg-slate-200" />
      </div>
      <PatientsTableSkeleton />
    </div>
  );
}
