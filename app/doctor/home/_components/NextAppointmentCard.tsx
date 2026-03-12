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
      <div className="bg-gradient-to-r from-emerald-50 to-emerald-100 border-2 border-emerald-300 rounded-lg p-6 sm:p-8">
        <p className="text-emerald-700 text-center font-medium">
          No upcoming appointments
        </p>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-lg p-6 sm:p-8 text-white shadow-lg">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <p className="text-emerald-100 text-sm font-semibold uppercase tracking-wide mb-2">
            Up Next
          </p>
          <h3 className="text-2xl sm:text-3xl font-bold mb-4">
            {appointment.patient_name}
          </h3>
          <div className="space-y-2 mb-6">
            <div className="flex items-center gap-3">
              <FaClock className="text-emerald-100" />
              <span className="text-emerald-50">{appointment.time}</span>
            </div>
            <div className="flex items-center gap-3">
              <FaTooth className="text-emerald-100" />
              <span className="text-emerald-50">
                {appointment.appointment_type}
              </span>
            </div>
          </div>
          <button className="bg-white text-emerald-600 px-6 py-2.5 rounded-lg font-semibold hover:bg-emerald-50 transition-colors flex items-center gap-2 group">
            Mark as In Progress
            <IoArrowForward className="group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
        <div className="text-emerald-200 text-5xl opacity-30 flex-shrink-0">
          <FaTooth />
        </div>
      </div>
    </div>
  );
}
