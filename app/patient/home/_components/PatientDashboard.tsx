"use client";

import { useEffect, useState } from "react";
import {
  IoCalendarOutline,
  IoDocumentTextOutline,
  IoTimeOutline,
  IoCheckmarkCircleOutline,
  IoChevronForwardOutline,
} from "react-icons/io5";
import { FaFacebook } from "react-icons/fa";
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
    <div className="w-full space-y-4 sm:space-y-6">
      <div className="bg-gradient-to-br from-emerald-500 to-green-600 rounded-xl sm:rounded-2xl p-4 sm:p-6 text-white shadow-md">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-lg sm:rounded-2xl bg-white/20 flex items-center justify-center text-lg sm:text-xl font-bold shrink-0">
            {patient.profile_photo_url ? (
              <img src={patient.profile_photo_url} alt={fullName} className="w-full h-full object-cover rounded-lg sm:rounded-2xl" />
            ) : (
              <span>{initial}</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-emerald-100 text-xs sm:text-sm">{greeting} 👋</p>
            <h1 className="text-lg sm:text-xl font-bold truncate">{fullName}</h1>
            <p className="text-emerald-100 text-xs mt-0.5 truncate">
              {[patient.city, patient.province].filter(Boolean).join(", ")}
              {memberSince ? ` · Member since ${memberSince}` : ""}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white rounded-lg sm:rounded-2xl p-3 sm:p-4 shadow-sm border border-gray-100">
            <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl ${stat.color} flex items-center justify-center mb-2 sm:mb-3`}>
              <stat.icon size={16} />
            </div>
            <p className="text-lg sm:text-2xl font-bold text-gray-800">{stat.value}</p>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 bg-white rounded-lg sm:rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <IoCalendarOutline size={18} className="text-emerald-600" />
              <h2 className="font-semibold text-gray-800 text-sm">Upcoming Appointments</h2>
            </div>
            {upcomingCount > 3 && (
              <a href="/patient/appointment" className="text-xs text-emerald-600 hover:text-emerald-700 flex items-center gap-0.5 font-medium">
                View all <IoChevronForwardOutline size={14} />
              </a>
            )}
          </div>
          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-gray-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : upcomingAppointments.length > 0 ? (
            <div className="p-5 space-y-3">
              {upcomingAppointments.map((apt) => {
                const doctors = Array.isArray(apt.doctors) ? apt.doctors[0] : apt.doctors;
                const doctorName = doctors ? `${doctors.first_name} ${doctors.last_name}` : "Unassigned";
                const aptDate = new Date(apt.appointment_date);
                const isToday = new Date().toDateString() === aptDate.toDateString();
                const isTomorrow = new Date(new Date().getTime() + 86400000).toDateString() === aptDate.toDateString();

                return (
                  <div key={apt.appointment_id} className="flex items-start gap-3 p-3 bg-emerald-50 rounded-lg border border-emerald-200">
                    <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center shrink-0">
                      <IoCalendarOutline size={16} className="text-emerald-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate">{doctorName}</p>
                      <p className="text-xs text-gray-600 mt-0.5">
                        {isToday ? "Today" : isTomorrow ? "Tomorrow" : aptDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })} at {apt.appointment_time}
                      </p>
                      <p className="text-xs text-gray-500 mt-1 capitalize">
                        {apt.type.replace(/_/g, " ")} · {apt.status === "pending" ? "Pending Approval" : apt.status}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-5 flex flex-col items-center justify-center py-10 text-center">
              <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center mb-3">
                <IoCalendarOutline size={28} className="text-gray-300" />
              </div>
              <p className="text-sm font-medium text-gray-500">No upcoming appointments</p>
              <p className="text-xs text-gray-400 mt-1">Book your next dental visit</p>
              <a href="/patient/appointment" className="mt-4 px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-xl hover:bg-emerald-700 transition-colors inline-block">
                Book Appointment
              </a>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <h2 className="font-semibold text-gray-800 text-sm mb-4">Your Information</h2>
            <div className="space-y-3">
              {[
                { label: "Email", value: patient.email },
                { label: "Phone", value: patient.phone },
                { label: "Location", value: [patient.city, patient.province].filter(Boolean).join(", ") },
              ].map((info) => (
                <div key={info.label}>
                  <p className="text-xs text-gray-400">{info.label}</p>
                  <p className="text-sm text-gray-700 font-medium truncate">{info.value || "—"}</p>
                </div>
              ))}
              {patient.facebook_link && (
                <div>
                  <p className="text-xs text-gray-400">Facebook</p>
                  <a href={patient.facebook_link} target="_blank" rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:underline flex items-center gap-1 font-medium">
                    <FaFacebook size={14} /> View Profile
                  </a>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <IoDocumentTextOutline size={18} className="text-violet-600" />
                <h2 className="font-semibold text-gray-800 text-sm">Dental Records</h2>
              </div>
              {completedCount > 0 && (
                <a href="/patient/records" className="text-xs text-emerald-600 hover:text-emerald-700 flex items-center gap-0.5 font-medium">
                  View all <IoChevronForwardOutline size={14} />
                </a>
              )}
            </div>
            {loading ? (
              <div className="p-5 h-20 bg-gray-100 rounded-lg animate-pulse" />
            ) : completedCount > 0 ? (
              <div className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-violet-100 rounded-xl flex items-center justify-center">
                    <IoDocumentTextOutline size={22} className="text-violet-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{completedCount} {completedCount === 1 ? "Record" : "Records"}</p>
                    <p className="text-xs text-gray-500 mt-0.5">From completed visits</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-5 flex flex-col items-center justify-center py-8 text-center">
                <div className="w-12 h-12 bg-gray-50 rounded-xl flex items-center justify-center mb-2">
                  <IoDocumentTextOutline size={22} className="text-gray-300" />
                </div>
                <p className="text-sm font-medium text-gray-500">No records yet</p>
                <p className="text-xs text-gray-400 mt-1">Records appear after your visit</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}