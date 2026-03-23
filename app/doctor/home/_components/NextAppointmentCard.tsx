"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IoArrowForward } from "react-icons/io5";
import { FaClock, FaTooth } from "react-icons/fa";
import { markAppointmentInProgress } from "@/app/actions/appointments";

interface NextAppointmentProps {
  appointment?: {
    id: string;
    display_id?: string;
    patient_name: string;
    patient_display_id?: string;
    appointment_type: string;
    time: string;
    status: string;
    appointment_date?: string;
    appointment_time?: string;
    duration_minutes?: number;
  };
}

export default function NextAppointmentCard({
  appointment,
}: NextAppointmentProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appointmentStatus, setAppointmentStatus] = useState(
    appointment?.status || "",
  );

  const formatAppointmentType = (type?: string) => {
    if (!type) return "\u2014";
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  // Calculate if button should be enabled (15 mins before start to 30 mins after end)
  const isButtonEnabled = () => {
    if (!appointment?.appointment_date || !appointment?.appointment_time) {
      return false;
    }

    // Check status
    if (
      !["scheduled", "confirmed", "re_scheduled"].includes(appointmentStatus)
    ) {
      return false;
    }

    const appointmentDateTime = new Date(
      `${appointment.appointment_date}T${appointment.appointment_time}`,
    );
    const now = new Date();

    // Calculate window: 15 mins before start to 30 mins after end
    const durationMinutes = appointment.duration_minutes || 0;
    const appointmentEndTime = new Date(
      appointmentDateTime.getTime() + durationMinutes * 60000,
    );

    const windowStart = new Date(appointmentDateTime.getTime() - 15 * 60000);
    const windowEnd = new Date(appointmentEndTime.getTime() + 30 * 60000);

    // Check if current time is within the window
    return now >= windowStart && now <= windowEnd;
  };

  const getDisabledTooltip = () => {
    if (!appointment?.appointment_date || !appointment?.appointment_time) {
      return "Missing appointment details";
    }

    if (
      !["scheduled", "confirmed", "re_scheduled"].includes(appointmentStatus)
    ) {
      return `Cannot start appointment with status: ${appointmentStatus}`;
    }

    const appointmentDateTime = new Date(
      `${appointment.appointment_date}T${appointment.appointment_time}`,
    );
    const now = new Date();

    const durationMinutes = appointment.duration_minutes || 0;
    const appointmentEndTime = new Date(
      appointmentDateTime.getTime() + durationMinutes * 60000,
    );

    const windowStart = new Date(appointmentDateTime.getTime() - 15 * 60000);
    const windowEnd = new Date(appointmentEndTime.getTime() + 30 * 60000);

    const minutesBeforeWindow = (windowStart.getTime() - now.getTime()) / 60000;
    const minutesAfterWindow = (now.getTime() - windowEnd.getTime()) / 60000;

    if (minutesBeforeWindow > 0) {
      return `Appointment window opens in ${Math.ceil(minutesBeforeWindow)} minutes`;
    }

    if (minutesAfterWindow > 0) {
      return `Appointment window ended ${Math.ceil(minutesAfterWindow)} minutes ago`;
    }

    return "Button should be enabled";
  };

  const handleStartAppointment = async () => {
    if (!appointment?.id || !isButtonEnabled()) return;

    setIsLoading(true);
    setError(null);

    const result = await markAppointmentInProgress(appointment.id);

    if (result.error) {
      setError(result.error);
      setIsLoading(false);
      return;
    }

    setIsLoading(false);
    // Update local status state
    setAppointmentStatus("in_progress");
    // Refresh server component data to update appointments table
    router.refresh();
  };

  const handleViewAppointment = () => {
    if (!appointment?.id) return;
    router.push(`/doctor/appointment?appointmentId=${appointment.id}`);
  };

  if (!appointment) {
    return (
      <div className="bg-linear-to-br from-emerald-50 to-emerald-100 border-2 border-emerald-300 rounded-lg p-8 h-full min-h-60 flex items-center justify-center">
        <p className="text-emerald-700 text-center font-medium text-base">
          No upcoming appointments
        </p>
      </div>
    );
  }

  return (
    <div className="bg-linear-to-br from-emerald-500 to-emerald-600 rounded-lg p-6 text-white shadow-lg h-full min-h-60 flex flex-col justify-between relative overflow-hidden">
      {/* Background Tooth Icon */}
      <div className="absolute top-6 right-8 text-emerald-200 text-7xl opacity-20">
        <FaTooth />
      </div>

      {/* Content */}
      <div className="relative z-10">
        <p className="text-emerald-100 text-xs font-semibold uppercase tracking-wide mb-1">
          Up Next
        </p>
        <div className="flex items-baseline gap-2 mb-3">
          <h3 className="text-lg font-bold line-clamp-2">
            {appointment.patient_name}
          </h3>
          {appointment.patient_display_id && (
            <span className="text-emerald-100 text-xs bg-emerald-400/30 px-2 py-0.5 rounded">
              {appointment.patient_display_id}
            </span>
          )}
        </div>
        {appointment.display_id && (
          <p
            onClick={handleViewAppointment}
            className="text-emerald-100 text-sm mb-3 cursor-pointer hover:text-white hover:underline transition-colors"
          >
            {appointment.display_id}
          </p>
        )}
      </div>

      <div className="space-y-2 mb-4 relative z-10">
        <div className="flex items-center gap-2">
          <FaClock className="text-emerald-100 text-sm" />
          <span className="text-emerald-50 text-sm">{appointment.time}</span>
        </div>
        <div className="flex items-center gap-2">
          <FaTooth className="text-emerald-100 text-sm" />
          <span className="text-emerald-50 text-sm line-clamp-1">
            {formatAppointmentType(appointment.appointment_type)}
          </span>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-4 p-2 bg-red-100/20 border border-red-200 rounded text-red-100 text-xs relative z-10">
          {error}
        </div>
      )}

      {/* In Progress Button */}
      <button
        onClick={handleStartAppointment}
        disabled={!isButtonEnabled() || isLoading}
        title={
          !isButtonEnabled()
            ? getDisabledTooltip()
            : "Mark appointment as in progress"
        }
        className={`px-3 py-2 rounded text-sm font-semibold flex items-center gap-1 group w-full justify-center relative z-10 transition-colors ${
          isButtonEnabled()
            ? "bg-white text-emerald-600 hover:bg-emerald-50"
            : "bg-gray-300 text-gray-600 cursor-not-allowed opacity-60"
        }`}
      >
        {isLoading ? "Starting..." : "In Progress"}
        <IoArrowForward className="text-xs group-hover:translate-x-0.5 transition-transform" />
      </button>
    </div>
  );
}
