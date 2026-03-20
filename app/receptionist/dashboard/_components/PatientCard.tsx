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
        className="cursor-pointer rounded-lg border-2 border-green-100 bg-white p-5 shadow-sm transition-all hover:border-green-300 hover:shadow-md"
      >
        <div className="flex items-start gap-3">
          <div className="rounded-full bg-green-100 p-2 text-green-600">
            <FaUser className="text-lg" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-gray-900">
              {patient.first_name} {patient.last_name}
            </h3>
            <p className="text-sm text-gray-500">ID: {patient.display_id}</p>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-sm text-gray-600">
          {patient.phone && (
            <div className="flex items-center gap-2">
              <FaPhone className="text-teal-600" />
              <span>{patient.phone}</span>
            </div>
          )}
          {patient.email && (
            <div className="flex items-center gap-2">
              <FaEnvelope className="text-green-600" />
              <span className="truncate">{patient.email}</span>
            </div>
          )}
          {patient.date_of_birth && (
            <div className="text-xs text-gray-500">
              DOB: {new Date(patient.date_of_birth).toLocaleDateString()}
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
