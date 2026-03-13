"use client";

import { IoArrowForward } from "react-icons/io5";
import { FaClock, FaTooth } from "react-icons/fa";

interface NextAppointmentProps {
  appointment?: {
    id: string;
    patient_name: string;
    appointment_type: string;
    time: string;
    status: string;
  };
}

export default function NextAppointmentCard({
  appointment,
}: NextAppointmentProps) {
  if (!appointment) {
    return (
      <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 border-2 border-emerald-300 rounded-lg p-6 h-full flex items-center justify-center">
        <p className="text-emerald-700 text-center font-medium">
          No upcoming appointments
        </p>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-lg p-4 text-white shadow-lg h-full flex flex-col justify-between relative overflow-hidden">
      {/* Background Tooth Icon */}
      <div className="absolute top-6 right-8 text-emerald-200 text-6xl opacity-20">
        <FaTooth />
      </div>

      {/* Content */}
      <div className="relative z-10">
        <p className="text-emerald-100 text-xs font-semibold uppercase tracking-wide mb-1">
          Up Next
        </p>
        <h3 className="text-base font-bold mb-3 line-clamp-2">
          {appointment.patient_name}
        </h3>
      </div>

      <div className="space-y-1 mb-3 relative z-10">
        <div className="flex items-center gap-2">
          <FaClock className="text-emerald-100 text-xs" />
          <span className="text-emerald-50 text-xs">{appointment.time}</span>
        </div>
        <div className="flex items-center gap-2">
          <FaTooth className="text-emerald-100 text-xs" />
          <span className="text-emerald-50 text-xs line-clamp-1">
            {appointment.appointment_type}
          </span>
        </div>
      </div>

      <button className="bg-white text-emerald-600 px-2 py-1 rounded text-xs font-semibold hover:bg-emerald-50 transition-colors flex items-center gap-1 group w-full justify-center relative z-10">
        In Progress
        <IoArrowForward className="text-xs group-hover:translate-x-0.5 transition-transform" />
      </button>
    </div>
  );
}
