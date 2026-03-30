export default function AppointmentsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-48 bg-gray-200 rounded" />
      <div className="h-4 w-64 bg-gray-100 rounded" />
      <div className="flex gap-4 border-b border-gray-200 pb-2">
        <div className="h-8 w-24 bg-gray-200 rounded" />
        <div className="h-8 w-32 bg-gray-100 rounded" />
      </div>
      <div className="grid grid-cols-7 gap-1">
        {[...Array(7)].map((_, i) => (
          <div key={i} className="h-5 rounded bg-gray-200" />
        ))}
      </div>
      <div className="space-y-1">
        {[...Array(5)].map((_, row) => (
          <div key={row} className="grid grid-cols-7 gap-1">
            {[...Array(7)].map((_, col) => (
              <div key={col} className="min-h-20 rounded-md border border-gray-100 bg-gray-50 p-1">
                <div className="mb-1 ml-auto h-3 w-5 rounded bg-gray-200" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}