import { ErrorType } from "./types";

interface ErrorAlertProps {
  error: string;
  errorType?: ErrorType;
  onGoBack?: () => void;
}

export default function ErrorAlert({ error, errorType, onGoBack }: ErrorAlertProps) {
  if (!error) return null;

  return (
    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-4 rounded-xl text-sm">
      <p className="leading-relaxed">{error}</p>
      
      {errorType === "account" && onGoBack && (
        <button
          onClick={onGoBack}
          className="mt-3 flex items-center gap-1 text-red-700 hover:text-red-800 font-medium underline decoration-red-300 hover:decoration-red-700 transition-colors"
        >
          ← Go back and fix my details
        </button>
      )}
    </div>
  );
}