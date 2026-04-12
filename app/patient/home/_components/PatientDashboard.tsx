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

  return (
    <div className="space-y-6 p-3 sm:p-4 md:p-6 max-w-7xl mx-auto">
      {/* Page Header - Minimal */}
      <div>
        <p className="text-xs text-gray-400 font-medium uppercase tracking-widest mb-1">{dateStr}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{greeting}, {firstName}</h1>
      </div>

      {/* Next Appointment - Priority Focus */}
      {nextVisit && (
        <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 p-6 shadow-sm hover:shadow-md transition-shadow">
          <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide mb-2">Your Next Appointment</p>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-3 h-3 rounded-full bg-emerald-600" />
                <h2 className="text-lg sm:text-xl font-bold text-gray-900">
                  {(Array.isArray(nextVisit.doctors) && nextVisit.doctors[0])
                    ? `${nextVisit.doctors[0].first_name} ${nextVisit.doctors[0].last_name}`
                    : !Array.isArray(nextVisit.doctors) && nextVisit.doctors
                    ? `${(nextVisit.doctors as any).first_name} ${(nextVisit.doctors as any).last_name}`
                    : "Unassigned"}
                </h2>
              </div>
              <p className="text-sm text-gray-700 mb-1">
                📅 {new Date(nextVisit.appointment_date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
              </p>
              <p className="text-sm text-gray-700">🕐 {nextVisit.appointment_time}</p>
            </div>
            <a href="/patient/appointment" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors shrink-0">
              Manage
            </a>
          </div>
        </div>
      )}

      {/* Quick Stats - Simplified to 2 key metrics */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="rounded-lg bg-white border border-gray-100 p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 rounded-full bg-blue-600" />
            <span className="text-xs text-gray-500 uppercase tracking-wide font-medium">Upcoming</span>
          </div>
          <p className="text-3xl font-bold text-gray-900">{upcomingCount}</p>
        </div>
        <div className="rounded-lg bg-white border border-gray-100 p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 rounded-full bg-emerald-600" />
            <span className="text-xs text-gray-500 uppercase tracking-wide font-medium">Completed</span>
          </div>
          <p className="text-3xl font-bold text-gray-900">{completedCount}</p>
        </div>
      </div>

      {/* Tab Panel */}
      <div className="rounded-xl bg-white border border-gray-200 shadow-sm overflow-hidden">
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
              {loading ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-24 bg-gray-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : upcomingAppointments.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs text-gray-500 uppercase font-semibold tracking-wide px-1 mb-3">Upcoming Appointments</p>
                  {upcomingAppointments.map((apt) => {
                    const doctors = Array.isArray(apt.doctors) ? apt.doctors[0] : apt.doctors;
                    const doctorName = doctors ? `${doctors.first_name} ${doctors.last_name}` : "Unassigned";
                    const aptDate = new Date(apt.appointment_date);

                    const statusColor =
                      apt.status === "confirmed"
                        ? "bg-green-50 text-green-700"
                        : apt.status === "pending"
                        ? "bg-blue-50 text-blue-700"
                        : apt.status === "completed"
                        ? "bg-gray-50 text-gray-700"
                        : "bg-red-50 text-red-700";

                    return (
                      <div key={apt.appointment_id} className="rounded-lg border border-gray-200 p-3 hover:bg-gray-50 transition-colors">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2">
                              <h3 className="font-semibold text-gray-900 text-sm">{doctorName}</h3>
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded ${statusColor}`}>
                                {apt.status === "pending" ? "Pending" : apt.status.charAt(0).toUpperCase() + apt.status.slice(1)}
                              </span>
                            </div>
                            <p className="text-xs text-gray-600">{aptDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {apt.appointment_time}</p>
                          </div>
                          <a href="/patient/appointment" className="text-emerald-600 hover:text-emerald-700 text-xs font-medium whitespace-nowrap">
                            Edit →
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-lg bg-gray-50 border border-gray-100 p-6 text-center text-gray-400 text-sm">
                  <IoCalendarOutline size={28} className="mx-auto mb-2 text-gray-300" />
                  <p className="text-gray-600">No upcoming appointments</p>
                  <a href="/patient/appointment" className="text-emerald-600 hover:text-emerald-700 font-medium text-xs mt-2 inline-block">
                    Book an appointment →
                  </a>
                </div>
              )}
            </div>
          )}

          {activeTab === "records" && (
            <div className="space-y-3">
              {loading ? (
                <div className="space-y-2">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-16 bg-gray-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : completedCount > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs text-gray-500 uppercase font-semibold tracking-wide px-1 mb-3">Dental Records</p>
                  <div className="rounded-lg border border-gray-200 p-3 bg-gradient-to-r from-violet-50 to-purple-50">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-violet-100 rounded-lg flex items-center justify-center shrink-0">
                          <IoDocumentTextOutline size={20} className="text-violet-600" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900 text-sm">
                            {completedCount} {completedCount === 1 ? "Record" : "Records"}
                          </h3>
                          <p className="text-xs text-gray-500">From completed visits</p>
                        </div>
                      </div>
                      <a href="/patient/records" className="text-violet-600 hover:text-violet-700 text-xs font-semibold whitespace-nowrap">
                        View →
                      </a>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-gray-50 border border-gray-100 p-6 text-center text-gray-400 text-sm">
                  <IoDocumentTextOutline size={28} className="mx-auto mb-2 text-gray-300" />
                  <p className="text-gray-600">No records yet</p>
                  <p className="text-xs text-gray-500 mt-1">Records will appear after your first visit</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}