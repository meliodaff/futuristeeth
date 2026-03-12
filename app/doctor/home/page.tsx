import { FaCalendar, FaTooth } from "react-icons/fa";
import { IoMdPeople } from "react-icons/io";
import { FaChartLine } from "react-icons/fa6";

export default async function HomePage() {
  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200 rounded-lg p-4 sm:p-6">
          <div className="text-3xl sm:text-4xl mb-2">
            <FaCalendar />
          </div>
          <h3 className="font-semibold text-sm sm:text-base text-emerald-900">
            Appointments
          </h3>
          <p className="text-xs sm:text-sm text-emerald-600 mt-1">
            Coming soon
          </p>
        </div>
        <div className="bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200 rounded-lg p-4 sm:p-6">
          <div className="text-3xl sm:text-4xl mb-2">
            <IoMdPeople />
          </div>
          <h3 className="font-semibold text-sm sm:text-base text-emerald-900">
            Patients
          </h3>
          <p className="text-xs sm:text-sm text-emerald-600 mt-1">
            Coming soon
          </p>
        </div>
        <div className="bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200 rounded-lg p-4 sm:p-6">
          <div className="text-3xl sm:text-4xl mb-2">
            <FaTooth />
          </div>
          <h3 className="font-semibold text-sm sm:text-base text-emerald-900">
            Oral Chart
          </h3>
          <p className="text-xs sm:text-sm text-emerald-600 mt-1">
            Coming soon
          </p>
        </div>
        <div className="bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200 rounded-lg p-4 sm:p-6">
          <div className="text-3xl sm:text-4xl mb-2">
            <FaChartLine />
          </div>
          <h3 className="font-semibold text-sm sm:text-base text-emerald-900">
            Reports
          </h3>
          <p className="text-xs sm:text-sm text-emerald-600 mt-1">
            Coming soon
          </p>
        </div>
      </div>
    </div>
  );
}
