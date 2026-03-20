export default function POSLoading() {
  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header Skeleton */}
      <div>
        <div className="h-10 bg-gray-200 rounded-lg w-40 mb-2 animate-pulse" />
        <div className="h-5 bg-gray-200 rounded-lg w-96 animate-pulse" />
      </div>

      {/* Main POS Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Items/Products Section */}
        <div className="lg:col-span-2">
          {/* Search Bar Skeleton */}
          <div className="mb-6">
            <div className="h-11 bg-gray-200 rounded-lg w-full animate-pulse" />
          </div>

          {/* Items Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="rounded-lg border border-gray-300 bg-white p-4 space-y-3"
              >
                <div className="h-32 bg-gray-200 rounded-lg animate-pulse" />
                <div className="h-5 bg-gray-200 rounded-lg w-20 animate-pulse" />
                <div className="h-4 bg-gray-200 rounded-lg w-28 animate-pulse" />
                <div className="h-10 bg-gray-200 rounded-lg w-full animate-pulse" />
              </div>
            ))}
          </div>
        </div>

        {/* Cart/Checkout Section */}
        <div className="lg:col-span-1">
          <div className="rounded-lg border border-gray-300 bg-white p-5 space-y-4 sticky top-4">
            {/* Cart Header */}
            <div className="h-7 bg-gray-200 rounded-lg w-24 animate-pulse" />

            {/* Cart Items */}
            <div className="space-y-3 border-t border-gray-300 pt-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="space-y-2">
                  <div className="h-4 bg-gray-200 rounded-lg w-32 animate-pulse" />
                  <div className="h-4 bg-gray-200 rounded-lg w-20 animate-pulse" />
                </div>
              ))}
            </div>

            {/* Divider */}
            <div className="border-t border-gray-300" />

            {/* Totals */}
            <div className="space-y-2">
              <div className="flex justify-between">
                <div className="h-4 bg-gray-200 rounded-lg w-16 animate-pulse" />
                <div className="h-4 bg-gray-200 rounded-lg w-20 animate-pulse" />
              </div>
              <div className="flex justify-between">
                <div className="h-4 bg-gray-200 rounded-lg w-16 animate-pulse" />
                <div className="h-4 bg-gray-200 rounded-lg w-20 animate-pulse" />
              </div>
              <div className="flex justify-between pt-2 border-t border-gray-300">
                <div className="h-6 bg-gray-200 rounded-lg w-20 animate-pulse" />
                <div className="h-6 bg-gray-200 rounded-lg w-24 animate-pulse" />
              </div>
            </div>

            {/* Buttons */}
            <div className="space-y-2 pt-4">
              <div className="h-11 bg-gray-200 rounded-lg w-full animate-pulse" />
              <div className="h-11 bg-gray-200 rounded-lg w-full animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
