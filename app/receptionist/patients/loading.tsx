function PatientsTableSkeleton() {
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {Array.from({ length: 5 }).map((_, index) => (
                <th key={index} className="px-4 py-3 text-left">
                  <div className="h-4 w-24 animate-pulse rounded bg-gray-200" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }).map((_, rowIndex) => (
              <tr
                key={rowIndex}
                className="border-b border-gray-100 last:border-b-0"
              >
                {Array.from({ length: 5 }).map((_, cellIndex) => (
                  <td key={cellIndex} className="px-4 py-3">
                    <div className="h-4 w-full animate-pulse rounded bg-gray-200" />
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
    <div className="space-y-4 sm:space-y-6 p-6">
      <div>
        <div className="h-10 w-40 animate-pulse rounded bg-gray-200" />
        <div className="mt-2 h-5 w-72 max-w-full animate-pulse rounded bg-gray-200" />
      </div>
      <PatientsTableSkeleton />
    </div>
  );
}
