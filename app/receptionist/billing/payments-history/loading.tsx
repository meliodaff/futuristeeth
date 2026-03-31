export default function PaymentsHistoryLoading() {
  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="h-10 w-48 bg-gray-200 rounded-lg animate-pulse" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="h-3 w-24 bg-gray-200 rounded animate-pulse" />
            <div className="mt-3 h-8 w-32 bg-gray-200 rounded animate-pulse" />
            <div className="mt-2 h-4 w-28 bg-gray-200 rounded animate-pulse" />
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
        <div className="h-10 w-full sm:w-80 bg-gray-200 rounded-lg animate-pulse" />
        <div className="h-10 w-40 bg-gray-200 rounded-lg animate-pulse" />
        <div className="h-10 w-40 bg-gray-200 rounded-lg animate-pulse" />
      </div>

      <div className="rounded-lg border border-gray-300 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-300">
                {["w-24", "w-20", "w-16", "w-28", "w-24", "w-16", "w-20", "w-16"].map(
                  (w, i) => (
                    <th key={i} className="px-6 py-3 text-left">
                      <div className={`h-4 ${w} bg-gray-200 rounded animate-pulse`} />
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 8 }).map((_, index) => (
                <tr key={index} className="border-b border-gray-300">
                  {["w-20", "w-32", "w-24", "w-20", "w-24", "w-16", "w-20", "w-20"].map(
                    (w, i) => (
                      <td key={i} className="px-6 py-4">
                        <div className={`h-4 ${w} bg-gray-100 rounded animate-pulse`} />
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="h-4 w-40 bg-gray-200 rounded animate-pulse" />
    </div>
  );
}