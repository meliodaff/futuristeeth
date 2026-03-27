export default function SuccessStep() {
  return (
    <div className="text-center space-y-4">
      <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
        <svg
          className="w-8 h-8 text-emerald-600"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M5 13l4 4L19 7"
          />
        </svg>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-1">
          Account Created Successfully!
        </h3>
        <p className="text-gray-600 text-sm">
          Your patient account has been created. Please check your email for
          confirmation details.
        </p>
      </div>

      <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-lg text-sm text-emerald-800">
        <p>Redirecting to login page in a moment...</p>
      </div>
    </div>
  );
}