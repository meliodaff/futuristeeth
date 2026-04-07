"use client";

import { useState } from "react";
import Link from "next/link";
import { FaCalendarAlt, FaChevronDown, FaChevronUp } from "react-icons/fa";
import type { PendingAppointmentRow } from "./types";

function formatTime(time: string): string {
  const [hourStr, minuteStr] = time.split(":");
  const hour = parseInt(hourStr, 10);
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minuteStr} ${period}`;
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00");
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatType(type: string): string {
  return type
    .replace(/_/g, " ")
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

type Props = {
  appointments: PendingAppointmentRow[];
  totalCount: number;
};

export default function PendingAppointmentsSection({ appointments, totalCount }: Props) {
  const [isExpanded, setIsExpanded] = useState(false);
  const displayed = isExpanded ? appointments : appointments.slice(0, 3);

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Header — clickable to toggle */}
      <button
        onClick={() => setIsExpanded((prev) => !prev)}
        className="cursor-pointer w-full px-5 py-4 flex items-center justify-between hover:bg-gray-50/60 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center shrink-0">
            <FaCalendarAlt className="text-orange-500 text-sm" />
          </div>
          <div className="text-left">
            <h2 className="text-sm font-semibold text-gray-900 leading-none">Pending Follow-up</h2>
            <p className="text-xs text-gray-400 mt-0.5">Needs confirmation</p>
          </div>
          {totalCount > 0 && (
            <span className="ml-1 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold bg-orange-100 text-orange-700">
              {totalCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {isExpanded && totalCount > 10 && (
            <Link
              href="/receptionist/appointment"
              onClick={(e) => e.stopPropagation()}
              className="text-xs font-medium text-[#045458] hover:text-[#0a6b70] transition-colors"
            >
              View all →
            </Link>
          )}
          {isExpanded
            ? <FaChevronUp className="text-gray-400 text-xs" />
            : <FaChevronDown className="text-gray-400 text-xs" />
          }
        </div>
      </button>

      {/* List — always visible, capped at 3 when collapsed, full when expanded */}
      <div className="border-t border-gray-100 divide-y divide-gray-50">
        {displayed.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mb-3">
              <FaCalendarAlt className="text-gray-300 text-base" />
            </div>
            <p className="text-sm text-gray-400">No pending appointments.</p>
          </div>
        ) : (
          displayed.map((appt) => (
            <div
              key={appt.appointment_id}
              className="px-5 py-3 flex items-center gap-4 hover:bg-gray-50/70 transition-colors"
            >
              <div className="shrink-0 text-center bg-orange-50 border border-orange-100 rounded-lg px-2.5 py-1.5 min-w-[48px]">
                <p className="text-xs font-bold text-orange-700 leading-none">
                  {formatDate(appt.appointment_date).split(" ")[0]}
                </p>
                <p className="text-sm font-bold text-orange-800 leading-none mt-0.5">
                  {formatDate(appt.appointment_date).split(" ")[1]}
                </p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-800 truncate">{appt.patient_name}</p>
                <p className="text-xs text-gray-400 mt-0.5 truncate">
                  {formatType(appt.type)} · {formatTime(appt.appointment_time)}
                </p>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-600">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Pending
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
