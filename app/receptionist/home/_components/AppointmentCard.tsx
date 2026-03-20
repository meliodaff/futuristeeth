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
    { bg: string; text: string; label: string }
  > = {
    scheduled: { bg: "bg-teal-100", text: "text-teal-700", label: "Scheduled" },
    confirmed: { bg: "bg-green-100", text: "text-green-700", label: "Confirmed" },
    completed: { bg: "bg-emerald-100", text: "text-emerald-700", label: "Completed" },
    cancelled: { bg: "bg-red-100", text: "text-red-700", label: "Cancelled" },
    "in-progress": { bg: "bg-amber-100", text: "text-amber-700", label: "In Progress" },
  };

  const config = statusConfig[status] || statusConfig.scheduled;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${config.bg} ${config.text}`}
    >
      {config.label}
    </span>
  );
}

export default function AppointmentCard({
  appointment,
}: AppointmentCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const patientName = appointment.patients
    ? `${appointment.patients.first_name} ${appointment.patients.last_name}`
    : "Unknown Patient";

  return (
    <>
      <div
        onClick={() => setIsModalOpen(true)}
        className="cursor-pointer rounded-lg border-2 border-teal-100 bg-white p-5 shadow-sm transition-all hover:border-teal-300 hover:shadow-md"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <h3 className="font-semibold text-gray-900">{patientName}</h3>
            <p className="text-sm text-gray-500">ID: {appointment.display_id}</p>
          </div>
          <StatusBadge status={appointment.status} />
        </div>

        <div className="mt-4 space-y-2 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <FaCalendar className="text-teal-600" />
            <span>{new Date(appointment.appointment_date).toLocaleDateString()}</span>
          </div>
          <div className="flex items-center gap-2">
            <FaClock className="text-amber-600" />
            <span>{appointment.appointment_time}</span>
          </div>
          <div className="flex items-center gap-2">
            <FaUser className="text-green-600" />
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
