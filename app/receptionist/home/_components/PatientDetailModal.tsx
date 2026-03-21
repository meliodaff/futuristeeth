"use client";

import { Patient } from "./types";
import { FaTimes, FaUser, FaEnvelope, FaPhone, FaMapMarkerAlt } from "react-icons/fa";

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#3B82F6]/20 bg-[#3B82F6]/5 px-5 py-4">
          <h2 className="text-lg font-semibold text-[#3B82F6]">
            Patient Details
          </h2>
          <button
            onClick={onClose}
            className="text-[#3B82F6]/50 transition-colors hover:text-[#3B82F6]"
          >
            <FaTimes className="text-lg" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-3 p-5">

          {/* Personal Information */}
          <div className="rounded-lg bg-gray-50 px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
              Personal Information
            </h3>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm">
                <FaUser className="text-[#3B82F6] shrink-0 text-xs" />
                <span className="text-gray-500 w-24 shrink-0">Full Name</span>
                <span className="font-medium text-gray-900">
                  {patient.first_name} {patient.last_name}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="w-3 shrink-0" />
                <span className="text-gray-500 w-24 shrink-0">Patient ID</span>
                <span className="font-medium text-gray-900">
                  {patient.display_id}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="w-3 shrink-0" />
                <span className="text-gray-500 w-24 shrink-0">Date of Birth</span>
                <span className="font-medium text-gray-900">{dateOfBirth}</span>
              </div>
              {patient.gender && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="w-3 shrink-0" />
                  <span className="text-gray-500 w-24 shrink-0">Gender</span>
                  <span className="font-medium text-gray-900 capitalize">
                    {patient.gender}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Contact Information */}
          <div className="rounded-lg bg-gray-50 px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
              Contact Information
            </h3>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm">
                <FaEnvelope className="text-[#3B82F6] shrink-0 text-xs" />
                <span className="text-gray-500 w-24 shrink-0">Email</span>
                <span className="font-medium text-gray-900 truncate">
                  {patient.email || (
                    <span className="text-gray-400 font-normal">No email on file</span>
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <FaPhone className="text-[#14B8A6] shrink-0 text-xs" />
                <span className="text-gray-500 w-24 shrink-0">Phone</span>
                <span className="font-medium text-gray-900">
                  {patient.phone || (
                    <span className="text-gray-400 font-normal">No phone on file</span>
                  )}
                </span>
              </div>
              {patient.address && (
                <div className="flex items-start gap-2 text-sm">
                  <FaMapMarkerAlt className="text-[#EF4444] shrink-0 text-xs mt-0.5" />
                  <span className="text-gray-500 w-24 shrink-0">Address</span>
                  <span className="font-medium text-gray-900">
                    {patient.address}
                  </span>
                </div>
              )}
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
          <button className="flex-1 rounded-lg bg-[#3B82F6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3B82F6]/90">
            Edit
          </button>
        </div>
      </div>
    </div>
  );
}