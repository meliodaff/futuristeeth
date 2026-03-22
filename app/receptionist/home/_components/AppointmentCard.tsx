"use client";

import { useState } from "react";
import { FaCalendar, FaClock, FaUser } from "react-icons/fa";
import { Appointment } from "./types";
import AppointmentDetailModal from "./AppointmentDetailModal";

interface AppointmentCardProps {
  appointment: Appointment;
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
    scheduled: {
      bg: "bg-[#3B82F6]/10",
      text: "text-[#3B82F6]",
      dot: "bg-[#3B82F6]",
      label: "Scheduled",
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
    "in-progress": {
      bg: "bg-[#EAB308]/10",
      text: "text-[#EAB308]",
      dot: "bg-[#EAB308]",
      label: "In Progress",
    },
  };

  const config = statusConfig[status] || statusConfig.scheduled;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${config.bg} ${config.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

export default function AppointmentCard({ appointment }: AppointmentCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const patientName = appointment.patients
    ? `${appointment.patients.first_name} ${appointment.patients.last_name}`
    : "Unknown Patient";

  return (
    <>
      <div
        onClick={() => setIsModalOpen(true)}
        className="cursor-pointer rounded-lg border border-[#14B8A6]/20 bg-white p-4 shadow-sm transition-all hover:border-[#14B8A6]/50 hover:shadow-md"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <h3 className="font-semibold text-gray-900">{patientName}</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              ID: {appointment.display_id}
            </p>
          </div>
          <StatusBadge status={appointment.status} />
        </div>

        <div className="mt-3 space-y-1.5 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <FaCalendar className="text-[#14B8A6] shrink-0" />
            <span>
              {new Date(appointment.appointment_date).toLocaleDateString()}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <FaClock className="text-[#EAB308] shrink-0" />
            <span>{appointment.appointment_time}</span>
          </div>
          <div className="flex items-center gap-2">
            <FaUser className="text-[#3B82F6] shrink-0" />
            <span className="capitalize">{appointment.type}</span>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <AppointmentDetailModal
          appointment={appointment}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </>
  );
}
