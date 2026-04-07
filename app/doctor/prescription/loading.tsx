export default function PrescriptionLoading() {
  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="space-y-2">
        <div className="animate-pulse bg-gray-100 rounded-md w-56 h-8" />
        <div className="animate-pulse bg-gray-100 rounded-md w-44 h-4" />
      </div>
      <div className="animate-pulse bg-emerald-50 border border-emerald-200 rounded-lg h-24" />
    </div>
  );
}
