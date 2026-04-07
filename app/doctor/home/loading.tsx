export default function DoctorHomeLoading() {
  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-pulse">

        {/* Page Header */}
        <div className="flex items-end justify-between">
          <div className="space-y-2">
            <div className="h-3 w-48 rounded bg-gray-200" />
            <div className="h-8 w-64 rounded bg-gray-200" />
            <div className="h-3 w-40 rounded bg-gray-100" />
          </div>
          <div className="hidden sm:block h-7 w-36 rounded-full bg-gray-200" />
        </div>

        {/* Pending Notes placeholder */}
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-gray-200 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-56 rounded bg-gray-200" />
              <div className="h-3 w-72 rounded bg-gray-100" />
              <div className="mt-2 space-y-1.5">
                {[...Array(2)].map((_, i) => (
                  <div key={i} className="h-10 rounded-lg bg-gray-100" />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Stat Cards */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <div className="h-4 w-44 rounded bg-gray-200" />
            <div className="h-8 w-36 rounded-lg bg-gray-200" />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gray-200 shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-3 w-16 rounded bg-gray-200" />
                  <div className="h-7 w-10 rounded bg-gray-200" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Table + Next Appointment */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {/* Table */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="border-b border-gray-100 px-4 py-3 flex gap-6">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-3 w-16 rounded bg-gray-200" />
              ))}
            </div>
            {[...Array(6)].map((_, i) => (
              <div key={i} className="px-4 py-3 flex gap-6 border-t border-gray-50">
                <div className="h-4 w-16 rounded bg-gray-200 shrink-0" />
                <div className="h-4 w-14 rounded bg-gray-200 shrink-0" />
                <div className="h-4 w-28 rounded bg-gray-200 shrink-0" />
                <div className="h-4 w-20 rounded bg-gray-100 shrink-0 hidden md:block" />
                <div className="h-5 w-16 rounded-full bg-gray-200 shrink-0" />
              </div>
            ))}
          </div>

          {/* Next Appointment Card */}
          <div className="bg-gray-200 rounded-xl h-60" />
        </div>

        {/* Outstanding Bills */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="h-5 w-36 rounded bg-gray-200" />
            <div className="h-3 w-16 rounded bg-gray-200" />
          </div>
          <div className="h-16 rounded-xl bg-gray-100 mb-4" />
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-gray-100" />
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
