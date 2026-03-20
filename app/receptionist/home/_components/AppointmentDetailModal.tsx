"use client";

import { Appointment } from "./types";
import { FaTimes } from "react-icons/fa";

interface AppointmentDetailModalProps {
  appointment: Appointment;
  onClose: () => void;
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-md">
      <div className="max-h-96 w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-teal-100 bg-gradient-to-r from-teal-50 to-green-50 p-4">
          <h2 className="text-xl font-semibold text-teal-900">Appointment Details</h2>
          <button
            onClick={onClose}
            className="text-teal-400 transition-colors hover:text-teal-600"
          >
            <FaTimes className="text-lg" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-4 p-4">
          {/* Patient Info */}
          <div className="rounded-lg bg-gray-50 p-4">
            <h3 className="font-semibold text-gray-900">Patient Information</h3>
            <div className="mt-2 space-y-2 text-sm text-gray-600">
              <div>
                <span className="font-medium text-gray-700">Name:</span> {patientName}
              </div>
              <div>
                <span className="font-medium text-gray-700">ID:</span>{" "}
                {appointment.patients?.display_id || "N/A"}
              </div>
              <div>
                <span className="font-medium text-gray-700">Date of Birth:</span>{" "}
                {patientDOB}
              </div>
            </div>
          </div>

          {/* Appointment Details */}
          <div className="rounded-lg bg-gray-50 p-4">
            <h3 className="font-semibold text-gray-900">Appointment Details</h3>
            <div className="mt-2 space-y-2 text-sm text-gray-600">
              <div>
                <span className="font-medium text-gray-700">Date:</span>{" "}
                {new Date(appointment.appointment_date).toLocaleDateString()}
              </div>
              <div>
                <span className="font-medium text-gray-700">Time:</span>{" "}
                {appointment.appointment_time}
              </div>
              <div>
                <span className="font-medium text-gray-700">Type:</span>{" "}
                <span className="capitalize">{appointment.type}</span>
              </div>
              <div>
                <span className="font-medium text-gray-700">Status:</span>{" "}
                <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-600">
                  {appointment.status}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex gap-2 border-t border-gray-200 p-4">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg bg-gray-100 px-4 py-2 text-center font-medium text-gray-700 transition-colors hover:bg-gray-200"
          >
            Close
          </button>
          <button className="flex-1 rounded-lg bg-teal-600 px-4 py-2 text-center font-medium text-white transition-colors hover:bg-teal-700">
            Edit
          </button>
        </div>
      </div>
    </div>
  );
}
