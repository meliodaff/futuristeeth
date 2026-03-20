"use client";

import { Patient } from "./types";
import { FaTimes } from "react-icons/fa";

interface PatientDetailModalProps {
  patient: Patient;
  onClose: () => void;
}

export default function PatientDetailModal({
  patient,
  onClose,
}: PatientDetailModalProps) {
  const dateOfBirth = patient.date_of_birth
    ? new Date(patient.date_of_birth).toLocaleDateString()
    : "N/A";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-md">
      <div className="max-h-96 w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-green-100 bg-gradient-to-r from-green-50 to-teal-50 p-4">
          <h2 className="text-xl font-semibold text-green-900">Patient Details</h2>
          <button
            onClick={onClose}
            className="text-green-400 transition-colors hover:text-green-600"
          >
            <FaTimes className="text-lg" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-4 p-4">
          {/* Personal Information */}
          <div className="rounded-lg bg-gray-50 p-4">
            <h3 className="font-semibold text-gray-900">Personal Information</h3>
            <div className="mt-2 space-y-2 text-sm text-gray-600">
              <div>
                <span className="font-medium text-gray-700">Full Name:</span>{" "}
                {patient.first_name} {patient.last_name}
              </div>
              <div>
                <span className="font-medium text-gray-700">Patient ID:</span>{" "}
                {patient.display_id}
              </div>
              <div>
                <span className="font-medium text-gray-700">Date of Birth:</span>{" "}
                {dateOfBirth}
              </div>
              {patient.gender && (
                <div>
                  <span className="font-medium text-gray-700">Gender:</span>{" "}
                  <span className="capitalize">{patient.gender}</span>
                </div>
              )}
            </div>
          </div>

          {/* Contact Information */}
          <div className="rounded-lg bg-gray-50 p-4">
            <h3 className="font-semibold text-gray-900">Contact Information</h3>
            <div className="mt-2 space-y-2 text-sm text-gray-600">
              {patient.email ? (
                <div>
                  <span className="font-medium text-gray-700">Email:</span>{" "}
                  {patient.email}
                </div>
              ) : (
                <div className="text-gray-500">No email on file</div>
              )}
              {patient.phone ? (
                <div>
                  <span className="font-medium text-gray-700">Phone:</span>{" "}
                  {patient.phone}
                </div>
              ) : (
                <div className="text-gray-500">No phone on file</div>
              )}
            </div>
          </div>

          {/* Address */}
          {patient.address && (
            <div className="rounded-lg bg-gray-50 p-4">
              <h3 className="font-semibold text-gray-900">Address</h3>
              <p className="mt-2 text-sm text-gray-600">{patient.address}</p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex gap-2 border-t border-gray-200 p-4">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg bg-gray-200 px-4 py-2 text-center font-medium text-gray-900 transition-colors hover:bg-gray-300"
          >
            Close
          </button>
          <button className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-center font-medium text-white transition-colors hover:bg-blue-700">
            Edit
          </button>
        </div>
      </div>
    </div>
  );
}
