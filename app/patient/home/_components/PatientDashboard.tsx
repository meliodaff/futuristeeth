"use client";

import { useEffect, useState } from "react";
import {
  IoCalendarOutline,
  IoDocumentTextOutline,
  IoTimeOutline,
  IoCheckmarkCircleOutline,
  IoChevronForwardOutline,
} from "react-icons/io5";
import { FaFacebook, FaCalendar, FaClock, FaFileInvoice } from "react-icons/fa";
import { supabase } from "@/lib/supabase/client";

export interface Patient {
  patient_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  city: string;
  province: string;
  facebook_link: string;
  profile_photo_url: string | null;
  created_at: string;
}

interface AppointmentData {
  appointment_id: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  type: string;
  doctors: {
    first_name: string;
    last_name: string;
  } | {
    first_name: string;
    last_name: string;
  }[] | null;
}

interface Props {
  patient: Patient;
}

export default function PatientDashboard({ patient }: Props) {
  const [appointments, setAppointments] = useState<AppointmentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"appointments" | "records">("appointments");

  const firstName = patient?.first_name || "Patient";
  const lastName = patient?.last_name || "";
  const fullName = [firstName, lastName].filter(Boolean).join(" ");
  const initial = firstName.charAt(0).toUpperCase();

  let memberSince = "";
  try {
    memberSince = new Date(patient.created_at).toLocaleDateString("en-PH", {
      year: "numeric",
      month: "long",
    });
  } catch { memberSince = ""; }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const dateStr = new Date().toLocaleDateString("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Fetch appointments
  useEffect(() => {
    const fetchAppointments = async () => {
      try {
        const { data } = await supabase
          .from("appointments")
          .select(`
            appointment_id,
            appointment_date,
            appointment_time,
            status,
            type,
            doctors (
              first_name,
              last_name
            )
          `)
          .eq("patient_id", patient.patient_id)
          .order("appointment_date", { ascending: true });

        setAppointments((data as AppointmentData[]) || []);
      } catch (err) {
        console.error("Error fetching appointments:", err);
      } finally {
        setLoading(false);
      }
    };

    if (patient.patient_id) {
      fetchAppointments();
    }
  }, [patient.patient_id]);

  // Calculate stats
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcomingCount = appointments.filter((apt) => {
    const aptDate = new Date(apt.appointment_date);
    aptDate.setHours(0, 0, 0, 0);
    return aptDate >= today && !["cancelled", "completed", "no_show"].includes(apt.status);
  }).length;

  const completedCount = appointments.filter((apt) => apt.status === "completed").length;

  const nextVisit = appointments.find((apt) => {
    const aptDate = new Date(apt.appointment_date);
    aptDate.setHours(0, 0, 0, 0);
    return aptDate >= today && !["cancelled", "no_show"].includes(apt.status);
  });

  const upcomingAppointments = appointments
    .filter((apt) => {
      const aptDate = new Date(apt.appointment_date);
      aptDate.setHours(0, 0, 0, 0);
      return aptDate >= today && !["cancelled", "no_show"].includes(apt.status);
    })
    .slice(0, 3);

  const stats = [
    { label: "Upcoming", value: upcomingCount.toString(), icon: IoCalendarOutline, color: "bg-blue-50 text-blue-600" },
    { label: "Completed", value: completedCount.toString(), icon: IoCheckmarkCircleOutline, color: "bg-emerald-50 text-emerald-600" },
    { label: "Records", value: appointments.length.toString(), icon: IoDocumentTextOutline, color: "bg-violet-50 text-violet-600" },
    {
      label: "Next Visit",
      value: nextVisit
        ? new Date(nextVisit.appointment_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })
        : "—",
      icon: IoTimeOutline,
      color: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-5 p-3 sm:p-4 md:p-6">
      {/* Page Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-xs text-gray-400 font-medium uppercase tracking-widest mb-1 line-clamp-1">{dateStr}</p>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Welcome back, {fullName}</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">{greeting}</p>
        </div>
        <div className="hidden sm:flex items-center gap-2 bg-gray-900 text-white text-xs font-semibold px-3 py-2 rounded-xl">
          <FaCalendar className="text-gray-400" />
          <span>{upcomingCount} upcoming</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3 md:gap-4 lg:gap-6">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white rounded-lg md:rounded-2xl p-3 sm:p-4 md:p-5 lg:p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className={`w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 rounded-lg md:rounded-xl ${stat.color} flex items-center justify-center mb-2 sm:mb-3 md:mb-4`}>
              <stat.icon size={16} className="sm:hidden" />
              <stat.icon size={18} className="hidden sm:block" />
            </div>
            <p className="text-lg sm:text-2xl md:text-3xl font-bold text-gray-800">{stat.value}</p>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Tab Panel */}
      <div className="rounded-xl bg-white border border-gray-200 shadow-sm overflow-hidden">
        {/* Appointment Status Breakdown */}
        <div className="p-3 sm:p-4 md:p-5 border-b border-gray-100">
          <h3 className="text-xs sm:text-sm font-bold text-gray-900 mb-2 sm:mb-3">Appointments This Month</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
            {[
              { label: "Confirmed", value: appointments.filter(a => a.status === "confirmed").length, color: "text-green-600", dot: "bg-green-600" },
              { label: "Pending", value: appointments.filter(a => a.status === "pending").length, color: "text-blue-600", dot: "bg-blue-600" },
              { label: "Completed", value: appointments.filter(a => a.status === "completed").length, color: "text-gray-600", dot: "bg-gray-600" },
              { label: "Cancelled", value: appointments.filter(a => a.status === "cancelled").length, color: "text-red-600", dot: "bg-red-600" },
            ].map((status) => (
              <div key={status.label} className="flex items-center gap-2">
                <div className="flex items-center gap-1 flex-1 min-w-0">
                  <div className={`w-2 h-2 rounded-full ${status.dot} shrink-0`} />
                  <span className="text-xs text-gray-600 truncate">{status.label}</span>
                </div>
                <span className={`text-lg font-bold ${status.color} shrink-0`}>{status.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-gray-100">
          <button
            onClick={() => setActiveTab("appointments")}
            className={`flex flex-1 items-center justify-center gap-2 px-4 py-3.5 text-sm font-medium transition-all ${
              activeTab === "appointments"
                ? "border-b-2 border-gray-900 text-gray-900 bg-gray-50"
                : "text-gray-400 hover:text-gray-700 hover:bg-gray-50"
            }`}
          >
            <FaClock className="text-base" />
            <span className="hidden sm:inline">Appointments</span>
          </button>
          <button
            onClick={() => setActiveTab("records")}
            className={`flex flex-1 items-center justify-center gap-2 px-4 py-3.5 text-sm font-medium transition-all ${
              activeTab === "records"
                ? "border-b-2 border-gray-900 text-gray-900 bg-gray-50"
                : "text-gray-400 hover:text-gray-700 hover:bg-gray-50"
            }`}
          >
            <FaFileInvoice className="text-base" />
            <span className="hidden sm:inline">Records</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-4">
          {activeTab === "appointments" && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">My Appointments</h2>
              {loading ? (
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-32 bg-gray-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : upcomingAppointments.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {upcomingAppointments.map((apt) => {
                    const doctors = Array.isArray(apt.doctors) ? apt.doctors[0] : apt.doctors;
                    const doctorName = doctors ? `${doctors.first_name} ${doctors.last_name}` : "Unassigned";
                    const aptDate = new Date(apt.appointment_date);
                    const isToday = new Date().toDateString() === aptDate.toDateString();
                    const isTomorrow = new Date(new Date().getTime() + 86400000).toDateString() === aptDate.toDateString();

                    const statusColor =
                      apt.status === "confirmed"
                        ? "bg-green-50 text-green-700"
                        : apt.status === "pending"
                        ? "bg-blue-50 text-blue-700"
                        : apt.status === "completed"
                        ? "bg-gray-50 text-gray-700"
                        : "bg-red-50 text-red-700";

                    return (
                      <div key={apt.appointment_id} className="rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow">
                        <div className="flex items-start justify-between mb-3">
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-md ${statusColor}`}>
                            {apt.status === "pending" ? "Pending Approval" : apt.status.charAt(0).toUpperCase() + apt.status.slice(1)}
                          </span>
                        </div>
                        <h3 className="font-semibold text-gray-900 mb-2">{doctorName}</h3>
                        <p className="text-xs text-gray-600 mb-1">
                          📅 {isToday ? "Today" : isTomorrow ? "Tomorrow" : aptDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                        </p>
                        <p className="text-xs text-gray-600 mb-1">
                          🕐 {apt.appointment_time}
                        </p>
                        <p className="text-xs text-gray-500 capitalize">
                          {apt.type.replace(/_/g, " ")}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-lg bg-gray-50 border border-gray-100 p-8 text-center text-gray-400 text-sm">
                  <IoCalendarOutline size={32} className="mx-auto mb-3 text-gray-300" />
                  <p>No upcoming appointments</p>
                  <a href="/patient/appointment" className="text-emerald-600 hover:text-emerald-700 font-medium text-xs mt-2 inline-block">
                    Book an appointment →
                  </a>
                </div>
              )}
            </div>
          )}

          {activeTab === "records" && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Dental Records</h2>
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-20 bg-gray-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : completedCount > 0 ? (
                <div className="space-y-3">
                  <div className="rounded-lg border border-gray-200 p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-violet-100 rounded-lg flex items-center justify-center shrink-0">
                        <IoDocumentTextOutline size={22} className="text-violet-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-gray-900 text-sm">
                          {completedCount} {completedCount === 1 ? "Record" : "Records"}
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5">From completed visits</p>
                      </div>
                      <a href="/patient/records" className="text-emerald-600 hover:text-emerald-700 text-xs font-medium">
                        View all →
                      </a>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-gray-50 border border-gray-100 p-8 text-center text-gray-400 text-sm">
                  <IoDocumentTextOutline size={32} className="mx-auto mb-3 text-gray-300" />
                  <p>No records yet</p>
                  <p className="text-xs mt-1">Records will appear after your first visit</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Profile Card */}
      <div className="bg-white rounded-lg md:rounded-2xl shadow-sm border border-gray-100 p-5 sm:p-6 md:p-7 hover:shadow-md transition-shadow">
        <h2 className="font-semibold text-gray-800 text-sm mb-4">Profile Information</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <p className="text-xs text-gray-400 mb-1">Name</p>
            <p className="text-sm font-semibold text-gray-800">{fullName}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-1">Email</p>
            <p className="text-sm font-semibold text-gray-800">{patient.email || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-1">Phone</p>
            <p className="text-sm font-semibold text-gray-800">{patient.phone || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-1">Location</p>
            <p className="text-sm font-semibold text-gray-800">{[patient.city, patient.province].filter(Boolean).join(", ") || "—"}</p>
          </div>
          {memberSince && (
            <div>
              <p className="text-xs text-gray-400 mb-1">Member Since</p>
              <p className="text-sm font-semibold text-gray-800">{memberSince}</p>
            </div>
          )}
          {patient.facebook_link && (
            <div>
              <p className="text-xs text-gray-400 mb-1">Facebook</p>
              <a href={patient.facebook_link} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-blue-600 hover:underline flex items-center gap-1">
                <FaFacebook size={14} /> View Profile
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}