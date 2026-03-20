"use client";

import { IoArrowForward } from "react-icons/io5";
import { FaClock, FaTooth } from "react-icons/fa";

interface NextAppointmentProps {
  appointment?: {
    id: string;
    display_id?: string;
    patient_name: string;
    patient_display_id?: string;
    appointment_type: string;
    time: string;
    status: string;
  };
}

export default function NextAppointmentCard({
  appointment,
}: NextAppointmentProps) {
  const formatAppointmentType = (type?: string) => {
    if (!type) return "\u2014";
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  if (!appointment) {
    return (
      <div className="bg-linear-to-br from-emerald-50 to-emerald-100 border-2 border-emerald-300 rounded-lg p-8 h-full min-h-60 flex items-center justify-center">
        <p className="text-emerald-700 text-center font-medium text-base">
          No upcoming appointments
        </p>
      </div>
    );
  }

  return (
    <div className="bg-linear-to-br from-emerald-500 to-emerald-600 rounded-lg p-6 text-white shadow-lg h-full min-h-60 flex flex-col justify-between relative overflow-hidden">
      {/* Background Tooth Icon */}
      <div className="absolute top-6 right-8 text-emerald-200 text-7xl opacity-20">
        <FaTooth />
      </div>

      {/* Content */}
      <div className="relative z-10">
        <p className="text-emerald-100 text-xs font-semibold uppercase tracking-wide mb-1">
          Up Next
        </p>
        <div className="flex items-baseline gap-2 mb-3">
          <h3 className="text-lg font-bold line-clamp-2">
            {appointment.patient_name}
          </h3>
          {appointment.patient_display_id && (
            <span className="text-emerald-100 text-xs bg-emerald-400/30 px-2 py-0.5 rounded">
              {appointment.patient_display_id}
            </span>
          )}
        </div>
        {appointment.display_id && (
          <p className="text-emerald-100 text-sm mb-3">
            {appointment.display_id}
          </p>
        )}
      </div>

      <div className="space-y-2 mb-4 relative z-10">
        <div className="flex items-center gap-2">
          <FaClock className="text-emerald-100 text-sm" />
          <span className="text-emerald-50 text-sm">{appointment.time}</span>
        </div>
        <div className="flex items-center gap-2">
          <FaTooth className="text-emerald-100 text-sm" />
          <span className="text-emerald-50 text-sm line-clamp-1">
            {formatAppointmentType(appointment.appointment_type)}
          </span>
        </div>
      </div>

      <button className="bg-white text-emerald-600 px-3 py-2 rounded text-sm font-semibold hover:bg-emerald-50 transition-colors flex items-center gap-1 group w-full justify-center relative z-10">
        In Progress
        <IoArrowForward className="text-xs group-hover:translate-x-0.5 transition-transform" />
      </button>
    </div>
  );
}
