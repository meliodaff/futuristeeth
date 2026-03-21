"use client";

import { useState } from "react";
import { FaUser, FaPhone, FaEnvelope } from "react-icons/fa";
import { Patient } from "./types";
import PatientDetailModal from "./PatientDetailModal";

interface PatientCardProps {
  patient: Patient;
}

export default function PatientCard({ patient }: PatientCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      <div
        onClick={() => setIsModalOpen(true)}
        className="cursor-pointer rounded-lg border border-[#3B82F6]/20 bg-white p-4 shadow-sm transition-all hover:border-[#3B82F6]/50 hover:shadow-md"
      >
        <div className="flex items-start gap-3">
          <div className="rounded-full bg-[#3B82F6]/10 p-2 text-[#3B82F6]">
            <FaUser className="text-base" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-gray-900">
              {patient.first_name} {patient.last_name}
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              ID: {patient.display_id}
            </p>
          </div>
        </div>

        <div className="mt-3 space-y-1.5 text-sm text-gray-600">
          {patient.phone && (
            <div className="flex items-center gap-2">
              <FaPhone className="text-[#14B8A6] shrink-0" />
              <span>{patient.phone}</span>
            </div>
          )}
          {patient.email && (
            <div className="flex items-center gap-2">
              <FaEnvelope className="text-[#3B82F6] shrink-0" />
              <span className="truncate">{patient.email}</span>
            </div>
          )}
          {patient.date_of_birth && (
            <div className="text-xs text-gray-400">
              DOB:{" "}
              {new Date(patient.date_of_birth).toLocaleDateString()}
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <PatientDetailModal
          patient={patient}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </>
  );
}