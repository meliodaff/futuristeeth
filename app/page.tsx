import Image from "next/image";
import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Futuristeeth</h1>
            <p className="text-emerald-600 text-xs font-medium">Your Smile, Our Priority</p>
          </div>
          <Link
            href="/login"
            className="px-6 py-2 bg-emerald-600 text-white font-medium rounded-lg hover:bg-emerald-700 transition-colors"
          >
            Sign In
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main>
        {/* Hero with Image */}
        <div className="relative bg-linear-to-r from-emerald-50 to-green-50 py-16">
          <div className="max-w-6xl mx-auto px-6 flex items-center gap-12">
            <div className="flex-1">
              <h2 className="text-5xl font-bold text-gray-900 mb-6">
                Smile with Confidence
              </h2>
              <p className="text-xl text-gray-600 mb-8">
                Futuristeeth makes it easy to book appointments, track your dental health, and manage your treatment journey from start to finish.
              </p>
              <Link
                href="/login"
                className="inline-block px-8 py-3 bg-emerald-600 text-white font-medium rounded-lg hover:bg-emerald-700 transition-colors"
              >
                Get Started
              </Link>
            </div>
            <div className="hidden lg:flex flex-1 justify-center">
              <div className="w-full max-w-sm h-96 bg-linear-to-br from-emerald-100 to-green-100 rounded-2xl flex items-center justify-center border-2 border-emerald-200">
                <div className="text-center">
                  <div className="text-6xl mb-4">😁</div>
                  <p className="text-emerald-700 font-medium">Modern Dental Care</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Features Section */}
        <div className="max-w-6xl mx-auto px-6 py-20">
          <h3 className="text-3xl font-bold text-gray-900 text-center mb-16">
            Why Choose Futuristeeth?
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-8 bg-emerald-50 border border-emerald-100 rounded-lg hover:shadow-lg hover:border-emerald-200 transition-all">
              <div className="text-4xl mb-4">📅</div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Book Anytime</h3>
              <p className="text-gray-600 text-sm">
                Schedule your appointments at your convenience. Real-time availability, instant confirmations, and easy rescheduling.
              </p>
            </div>
            <div className="p-8 bg-green-50 border border-green-100 rounded-lg hover:shadow-lg hover:border-green-200 transition-all">
              <div className="text-4xl mb-4">📄</div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Your Health Records</h3>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Your Health Records</h3>
              <p className="text-gray-600 text-sm">
                Access your complete dental history, treatment plans, and X-rays anytime you need them. Secure and private.
              </p>
            </div>
            <div className="p-8 bg-emerald-50 border border-emerald-100 rounded-lg hover:shadow-lg hover:border-emerald-200 transition-all">
              <div className="text-4xl mb-4">💚</div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">We Care About You</h3>
              <p className="text-gray-600 text-sm">
                Professional, personalized care from our compassionate team. Your smile is our mission and your health is our priority.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-emerald-50 mt-20">
        <div className="max-w-6xl mx-auto px-6 py-8 text-center text-gray-600 text-sm">
          <p>© 2024 Futuristeeth. All rights reserved. | Helping you smile with confidence.</p>
        </div>
      </footer>
    </div>
  );
}
