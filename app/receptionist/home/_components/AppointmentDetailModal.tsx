"use client";

import { Appointment } from "./types";
import { FaTimes, FaCalendar, FaClock, FaTooth, FaUser } from "react-icons/fa";

interface AppointmentDetailModalProps {
  appointment: Appointment;
  onClose: () => void;
}

function StatusBadge({ status }: { status: string }) {
  const statusConfig: Record<
    string,
    { bg: string; text: string; dot: string; label: string }
  > = {
    confirmed: {
      bg: "bg-[#22C55E]/10",
      text: "text-[#22C55E]",
      dot: "bg-[#22C55E]",
      label: "Confirmed",
    },
    completed: {
      bg: "bg-[#22C55E]/10",
      text: "text-[#22C55E]",
      dot: "bg-[#22C55E]",
      label: "Completed",
    },
    pending: {
      bg: "bg-[#3B82F6]/10",
      text: "text-[#3B82F6]",
      dot: "bg-[#3B82F6]",
      label: "Pending",
    },
    re_scheduled: {
      bg: "bg-[#8B5CF6]/10",
      text: "text-[#8B5CF6]",
      dot: "bg-[#8B5CF6]",
      label: "Re Scheduled",
    },
    pending: {
      bg: "bg-[#EAB308]/10",
      text: "text-[#EAB308]",
      dot: "bg-[#EAB308]",
      label: "Pending",
    },
    "in-progress": {
      bg: "bg-[#EAB308]/10",
      text: "text-[#EAB308]",
      dot: "bg-[#EAB308]",
      label: "In Progress",
    },
    cancelled: {
      bg: "bg-[#EF4444]/10",
      text: "text-[#EF4444]",
      dot: "bg-[#EF4444]",
      label: "Cancelled",
    },
    "no-show": {
      bg: "bg-[#6B7280]/10",
      text: "text-[#6B7280]",
      dot: "bg-[#6B7280]",
      label: "No Show",
    },
  };

  const config = statusConfig[status] || statusConfig.pending;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${config.bg} ${config.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

export default function AppointmentDetailModal({
  appointment,
  onClose,
}: AppointmentDetailModalProps) {
  const patientName = appointment.patients
    ? `${appointment.patients.first_name} ${appointment.patients.last_name}`
    : "Unknown Patient";

  const patientDOB = appointment.patients?.date_of_birth
    ? new Date(appointment.patients.date_of_birth).toLocaleDateString()
    : "N/A";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-teal-100 bg-gradient-to-r from-teal-50 to-green-50 px-5 py-4">
          <h2 className="text-lg font-semibold text-teal-900">
            Appointment Details
          </h2>
          <button
            onClick={onClose}
            className="text-teal-400 transition-colors hover:text-teal-600"
          >
            <FaTimes className="text-lg" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-3 p-5">
          {/* Patient Info */}
          <div className="rounded-lg bg-gray-50 px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
              Patient Information
            </h3>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm">
                <FaUser className="text-[#3B82F6] shrink-0 text-xs" />
                <span className="text-gray-500 w-24 shrink-0">Name</span>
                <span className="font-medium text-gray-900">{patientName}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="text-[#3B82F6] shrink-0 text-xs">🪪</span>
                <span className="text-gray-500 w-24 shrink-0">Patient ID</span>
                <span className="font-medium text-gray-900">
                  {appointment.patients?.display_id || "N/A"}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="text-[#3B82F6] shrink-0 text-xs">🎂</span>
                <span className="text-gray-500 w-24 shrink-0">
                  Date of Birth
                </span>
                <span className="font-medium text-gray-900">{patientDOB}</span>
              </div>
            </div>
          </div>

          {/* Appointment Details */}
          <div className="rounded-lg bg-gray-50 px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
              Appointment Details
            </h3>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm">
                <FaCalendar className="text-[#14B8A6] shrink-0 text-xs" />
                <span className="text-gray-500 w-24 shrink-0">Date</span>
                <span className="font-medium text-gray-900">
                  {new Date(appointment.appointment_date).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <FaClock className="text-[#EAB308] shrink-0 text-xs" />
                <span className="text-gray-500 w-24 shrink-0">Time</span>
                <span className="font-medium text-gray-900">
                  {appointment.appointment_time}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <FaTooth className="text-[#14B8A6] shrink-0 text-xs" />
                <span className="text-gray-500 w-24 shrink-0">Type</span>
                <span className="font-medium text-gray-900 capitalize">
                  {appointment.type}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="w-3 shrink-0" />
                <span className="text-gray-500 w-24 shrink-0">Status</span>
                <StatusBadge status={appointment.status} />
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex gap-2 border-t border-gray-100 px-5 py-4">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
          >
            Close
          </button>
          <button className="flex-1 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-700">
            Edit
          </button>
        </div>
      </div>
    </div>
  );
}
