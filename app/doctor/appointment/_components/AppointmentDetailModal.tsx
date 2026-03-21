"use client";

import { useState } from "react";
import { AppointmentView, getStatusStyle, formatLabel } from "../types";
import TreatmentRecordModal from "./TreatmentRecordModal";

type Props = {
  appointment: AppointmentView;
  onClose: () => void;
};

export default function AppointmentDetailModal({
  appointment,
  onClose,
}: Props) {
  const [showTreatmentModal, setShowTreatmentModal] = useState(false);
  const s = getStatusStyle(appointment.status);
  const canRecordTreatment =
    appointment.status === "in_progress" || appointment.status === "completed";

  // Safely resolve display values with fallbacks
  const typeDisplay =
    appointment.typeLabel || formatLabel(appointment.type) || "—";
  const statusDisplay =
    appointment.statusLabel || formatLabel(appointment.status) || "—";

  const rows = [
    {
      label: "Date & Time",
      value: new Date(appointment.time).toLocaleString("en-US", {
        weekday: "short",
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
    },
    { label: "Duration", value: appointment.duration || "—" },
    { label: "Type", value: typeDisplay },
  ];

  return (
    <div
      className="fixed inset-0 bg-black/30 backdrop-blur-[2px] flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div className="px-6 py-5" style={{ backgroundColor: s.event }}>
          <h3 className="text-base font-bold text-white tracking-wide">
            Appointment Details
          </h3>
          <p className="text-white/80 text-sm mt-0.5 font-medium">
            {appointment.patient}
          </p>
        </div>

        {/* ── Body ── */}
        <div className="px-6 py-5 space-y-4">
          {/* Info rows */}
          {rows.map(({ label, value }) => (
            <div
              key={label}
              className="flex justify-between items-start gap-4 text-sm"
            >
              <span className="font-semibold shrink-0">{label}</span>
              <span className="text-gray-800 font-medium text-right">
                {value}
              </span>
            </div>
          ))}

          {/* Status row with badge */}
          <div className="flex justify-between items-center text-sm">
            <span className="font-semibold">Status</span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${s.bg} ${s.text}`}
            >
              <span
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{ backgroundColor: s.event }}
              />
              {statusDisplay}
            </span>
          </div>

          {/* Divider */}
          <div className="border-t border-gray-100" />

          {/* Notes */}
          {appointment.notes ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide mb-1.5">
                Notes
              </p>
              <p className="text-sm text-gray-700 leading-relaxed">
                {appointment.notes}
              </p>
            </div>
          ) : (
            <p className="text-xs text-gray-400 italic">
              No notes for this appointment.
            </p>
          )}

          {!canRecordTreatment && (
            <div className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
              Treatments can only be recorded when the appointment status is In
              Progress or Completed.
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="px-6 pb-6 flex gap-3">
          <button
            className="flex-1 py-2.5 bg-gray-400 text-white text-sm font-semibold rounded-xl hover:bg-gray-500 active:scale-[0.98] transition-all"
            onClick={onClose}
          >
            Close
          </button>
          <button
            className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all ${
              canRecordTreatment
                ? "bg-blue-600 text-white hover:bg-blue-700 active:scale-[0.98]"
                : "cursor-not-allowed bg-gray-200 text-gray-400"
            }`}
            onClick={() => {
              if (canRecordTreatment) {
                setShowTreatmentModal(true);
              }
            }}
            disabled={!canRecordTreatment}
          >
            Record Treatment
          </button>
        </div>
      </div>

      {/* Treatment Record Modal */}
      {showTreatmentModal && (
        <TreatmentRecordModal
          appointment={{
            appointment_id: appointment.appointment_id,
            patient_id: appointment.patient_id,
            doctor_id: appointment.doctor_id,
            patient: appointment.patient,
            appointmentDateLabel: new Date(appointment.time).toLocaleString(
              "en-US",
              {
                month: "long",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              },
            ),
          }}
          onClose={() => setShowTreatmentModal(false)}
          onSuccess={() => {
            // Could refresh appointments here if needed
          }}
        />
      )}
    </div>
  );
}
