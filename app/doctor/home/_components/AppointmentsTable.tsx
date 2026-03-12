"use client";

import React, { useState } from "react";

// Status Badge Component
function StatusBadge({ status }: { status: string }) {
  const statusConfig: Record<
    string,
    { bg: string; text: string; label: string }
  > = {
    scheduled: {
      bg: "bg-blue-100",
      text: "text-blue-800",
      label: "Scheduled",
    },
    confirmed: {
      bg: "bg-green-100",
      text: "text-green-800",
      label: "Confirmed",
    },
    completed: {
      bg: "bg-emerald-100",
      text: "text-emerald-800",
      label: "Completed",
    },
    cancelled: {
      bg: "bg-red-100",
      text: "text-red-800",
      label: "Cancelled",
    },
    "in-progress": {
      bg: "bg-amber-100",
      text: "text-amber-800",
      label: "In Progress",
    },
  };

  const config = statusConfig[status] || statusConfig.scheduled;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}
    >
      {config.label}
    </span>
  );
}

// Appointments Table Component
export default function AppointmentsTable({
  appointments,
}: {
  appointments: any[];
}) {
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  }>({
    key: "appointment_date",
    direction: "asc",
  });

  // Static mock appointments data
  const mockAppointments = [
    {
      id: "1",
      appointment_date: new Date().toISOString(),
      patient_name: "John Doe",
      patient_age: 32,
      appointment_type: "Checkup",
      status: "scheduled",
      time: "09:00 AM",
    },
    {
      id: "2",
      appointment_date: new Date().toISOString(),
      patient_name: "Jane Smith",
      patient_age: 28,
      appointment_type: "Cleaning",
      status: "confirmed",
      time: "10:30 AM",
    },
    {
      id: "3",
      appointment_date: new Date().toISOString(),
      patient_name: "Robert Brown",
      patient_age: 45,
      appointment_type: "Root Canal",
      status: "in-progress",
      time: "11:00 AM",
    },
    {
      id: "4",
      appointment_date: new Date().toISOString(),
      patient_name: "Sarah Johnson",
      patient_age: 35,
      appointment_type: "Filling",
      status: "completed",
      time: "01:00 PM",
    },
    {
      id: "5",
      appointment_date: new Date().toISOString(),
      patient_name: "Michael Lee",
      patient_age: 50,
      appointment_type: "Consultation",
      status: "cancelled",
      time: "02:30 PM",
    },
  ];

  // Helper function to convert 12-hour time to minutes for proper sorting
  const timeToMinutes = (timeStr: string): number => {
    const [time, period] = timeStr.split(" ");
    const [hours, minutes] = time.split(":").map(Number);
    let totalMinutes = hours * 60 + minutes;
    if (period === "PM" && hours !== 12) totalMinutes += 12 * 60;
    if (period === "AM" && hours === 12) totalMinutes = minutes;
    return totalMinutes;
  };

  // Sort function
  const sortedAppointments = [...mockAppointments].sort((a, b) => {
    let aValue: any = a[sortConfig.key as keyof typeof a];
    let bValue: any = b[sortConfig.key as keyof typeof b];

    // Special handling for time column
    if (sortConfig.key === "time") {
      aValue = timeToMinutes(aValue);
      bValue = timeToMinutes(bValue);
    }

    if (aValue < bValue) {
      return sortConfig.direction === "asc" ? -1 : 1;
    }
    if (aValue > bValue) {
      return sortConfig.direction === "asc" ? 1 : -1;
    }
    return 0;
  });

  const handleSort = (key: string) => {
    setSortConfig({
      key,
      direction:
        sortConfig.key === key && sortConfig.direction === "asc"
          ? "desc"
          : "asc",
    });
  };

  const SortIcon = ({ column }: { column: string }) => {
    if (sortConfig.key !== column) {
      return <span className="text-gray-300">↕</span>;
    }
    return sortConfig.direction === "asc" ? (
      <span className="text-emerald-600">↑</span>
    ) : (
      <span className="text-emerald-600">↓</span>
    );
  };

  return (
    <div className="bg-white border border-emerald-200 rounded-lg overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-emerald-50 border-b border-emerald-200">
              <th className="px-4 sm:px-6 py-3 text-left">
                <button
                  onClick={() => handleSort("time")}
                  className="flex items-center gap-2 hover:text-emerald-700 font-semibold text-emerald-900"
                >
                  Time <SortIcon column="time" />
                </button>
              </th>
              <th className="px-4 sm:px-6 py-3 text-left">
                <button
                  onClick={() => handleSort("patient_name")}
                  className="flex items-center gap-2 hover:text-emerald-700 font-semibold text-emerald-900"
                >
                  Patient Name <SortIcon column="patient_name" />
                </button>
              </th>
              <th className="px-4 sm:px-6 py-3 text-left">
                <button
                  onClick={() => handleSort("patient_age")}
                  className="flex items-center gap-2 hover:text-emerald-700 font-semibold text-emerald-900"
                >
                  Age <SortIcon column="patient_age" />
                </button>
              </th>
              <th className="px-4 sm:px-6 py-3 text-left">
                <button
                  onClick={() => handleSort("appointment_type")}
                  className="flex items-center gap-2 hover:text-emerald-700 font-semibold text-emerald-900"
                >
                  Type <SortIcon column="appointment_type" />
                </button>
              </th>
              <th className="px-4 sm:px-6 py-3 text-left">
                <button
                  onClick={() => handleSort("status")}
                  className="flex items-center gap-2 hover:text-emerald-700 font-semibold text-emerald-900"
                >
                  Status <SortIcon column="status" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-emerald-100">
            {sortedAppointments.map((appointment) => (
              <tr
                key={appointment.id}
                className="hover:bg-emerald-50/50 transition-colors"
              >
                <td className="px-4 sm:px-6 py-3 text-emerald-900 font-medium">
                  {appointment.time}
                </td>
                <td className="px-4 sm:px-6 py-3 text-emerald-700">
                  {appointment.patient_name}
                </td>
                <td className="px-4 sm:px-6 py-3 text-emerald-600">
                  {appointment.patient_age}
                </td>
                <td className="px-4 sm:px-6 py-3 text-emerald-600">
                  {appointment.appointment_type}
                </td>
                <td className="px-4 sm:px-6 py-3">
                  <StatusBadge status={appointment.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sortedAppointments.length === 0 && (
        <div className="px-4 sm:px-6 py-8 text-center text-emerald-600">
          No appointments scheduled for today
        </div>
      )}
    </div>
  );
}
