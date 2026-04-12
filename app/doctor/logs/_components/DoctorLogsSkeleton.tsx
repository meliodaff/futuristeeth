export default function DoctorLogsSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-6 animate-pulse">
      <div>
        <div className="h-9 w-48 rounded bg-slate-200" />
        <div className="mt-2 h-5 w-72 rounded bg-slate-100" />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-6">
          <div className="h-6 w-20 rounded bg-slate-200" />
        </div>
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6 sm:p-6">
          <div className="h-10 rounded bg-slate-100 lg:col-span-2" />
          <div className="h-10 rounded bg-slate-100" />
          <div className="h-10 rounded bg-slate-100" />
          <div className="h-10 rounded bg-slate-100" />
          <div className="h-10 rounded bg-slate-100" />
          <div className="h-10 rounded bg-slate-100" />
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {Array.from({ length: 6 }).map((_, index) => (
                  <th key={index} className="px-4 py-3 text-left">
                    <div className="h-3 w-16 rounded bg-slate-200" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 8 }).map((_, rowIndex) => (
                <tr key={rowIndex} className="border-b border-slate-100 last:border-b-0">
                  {Array.from({ length: 6 }).map((__, colIndex) => (
                    <td key={colIndex} className="px-4 py-3">
                      <div className="h-4 w-full max-w-[180px] rounded bg-slate-100" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="m-3 h-11 rounded-lg border border-slate-200 bg-slate-50" />
      </section>
    </div>
  );
}
