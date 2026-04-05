"use client";

interface PasswordValidationProps {
  password: string;
}

export default function PasswordValidation({ password }: PasswordValidationProps) {
  // Check each requirement
  const hasMinLength = password.length >= 8;
  const hasLowercase = /[a-z]/.test(password);
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumbers = /[0-9]/.test(password);
  const hasSpecialChars = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);

  // Count how many of the "3 of the following" are met
  const complexityCount = [hasLowercase, hasUppercase, hasNumbers, hasSpecialChars].filter(Boolean).length;
  const hasSufficientComplexity = complexityCount >= 3;

  // Overall password validity
  const isValid = hasMinLength && hasSufficientComplexity;

  const Checkmark = ({ checked }: { checked: boolean }) => (
    <svg className={`w-5 h-5 ${checked ? "text-emerald-600" : "text-gray-300"}`} viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
    </svg>
  );

  return (
    <div className={`mt-3 p-4 rounded-lg border ${
      password === "" 
        ? "border-gray-200 bg-gray-50" 
        : isValid 
          ? "border-emerald-200 bg-emerald-50" 
          : "border-amber-200 bg-amber-50"
    }`}>
      <p className={`text-sm font-medium mb-3 ${
        password === ""
          ? "text-gray-700"
          : isValid
            ? "text-emerald-700"
            : "text-black"
      }`}>
        Your password must contain:
      </p>

      {/* Minimum 8 characters */}
      <div className="flex items-center gap-2 mb-2">
        <Checkmark checked={hasMinLength} />
        <span className={`text-sm ${hasMinLength ? "text-emerald-600" : "text-gray-600"}`}>
          At least 8 characters
        </span>
      </div>

      {/* Uppercase letters */}
      <div className="flex items-center gap-2 mb-2">
        <Checkmark checked={hasUppercase} />
        <span className={`text-sm ${hasUppercase ? "text-emerald-600" : "text-gray-600"}`}>
          Upper case letters (A–Z)
        </span>
      </div>

      {/* Numbers */}
      <div className="flex items-center gap-2 mb-2">
        <Checkmark checked={hasNumbers} />
        <span className={`text-sm ${hasNumbers ? "text-emerald-600" : "text-gray-600"}`}>
          Numbers (0–9)
        </span>
      </div>

      {/* Special characters */}
      <div className="flex items-center gap-2">
        <Checkmark checked={hasSpecialChars} />
        <span className={`text-sm ${hasSpecialChars ? "text-emerald-600" : "text-gray-600"}`}>
          Special characters (e.g. !@#$%^&*)
        </span>
      </div>
        </div>
  );
}
