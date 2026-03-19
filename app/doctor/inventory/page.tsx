export default function InventoryPage() {
  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          Inventory
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Manage dental supplies, track stock levels, and monitor restocking.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Coming Soon
        </p>
        <h2 className="mt-2 text-xl font-semibold text-slate-900">
          Inventory module is under construction
        </h2>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl">
          This page will include stock tracking, low-stock alerts, and item
          movement history.
        </p>
      </div>
    </div>
  );
}
