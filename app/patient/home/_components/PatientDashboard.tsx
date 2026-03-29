"use client";

import {
  IoCalendarOutline,
  IoDocumentTextOutline,
  IoTimeOutline,
  IoCheckmarkCircleOutline,
  IoChevronForwardOutline,
} from "react-icons/io5";
import { FaFacebook } from "react-icons/fa";

interface Patient {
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

export default function PatientDashboard({ patient }: { patient: Patient }) {
  const fullName = `${patient.first_name} ${patient.last_name}`;
  const initials = `${patient.first_name[0]}${patient.last_name[0]}`.toUpperCase();
  const memberSince = new Date(patient.created_at).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
  });

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="max-w-5xl mx-auto space-y-6">

      {/* Welcome Banner */}
      <div className="bg-gradient-to-br from-emerald-500 to-green-600 rounded-2xl p-6 text-white shadow-md">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center text-xl font-bold shrink-0 backdrop-blur-sm">
            {patient.profile_photo_url ? (
              <img src={patient.profile_photo_url} alt={fullName} className="w-full h-full object-cover rounded-2xl" />
            ) : (
              initials
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-emerald-100 text-sm">{greeting} 👋</p>
            <h1 className="text-xl font-bold truncate">{fullName}</h1>
            <p className="text-emerald-100 text-xs mt-0.5">
              {patient.city}, {patient.province} · Member since {memberSince}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Upcoming", value: "—", icon: IoCalendarOutline, color: "bg-blue-50 text-blue-600" },
          { label: "Completed", value: "—", icon: IoCheckmarkCircleOutline, color: "bg-emerald-50 text-emerald-600" },
          { label: "Records", value: "—", icon: IoDocumentTextOutline, color: "bg-violet-50 text-violet-600" },
          { label: "Next Visit", value: "—", icon: IoTimeOutline, color: "bg-amber-50 text-amber-600" },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <div className={`w-9 h-9 rounded-xl ${stat.color} flex items-center justify-center mb-3`}>
              <stat.icon size={18} />
            </div>
            <p className="text-2xl font-bold text-gray-800">{stat.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid lg:grid-cols-3 gap-6">

        {/* Upcoming Appointments */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <IoCalendarOutline size={18} className="text-emerald-600" />
              <h2 className="font-semibold text-gray-800 text-sm">Upcoming Appointments</h2>
            </div>
            <button className="text-xs text-emerald-600 hover:text-emerald-700 flex items-center gap-0.5 font-medium">
              View all <IoChevronForwardOutline size={14} />
            </button>
          </div>
          <div className="p-5 flex flex-col items-center justify-center py-10 text-center">
            <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center mb-3">
              <IoCalendarOutline size={28} className="text-gray-300" />
            </div>
            <p className="text-sm font-medium text-gray-500">No upcoming appointments</p>
            <p className="text-xs text-gray-400 mt-1">Book your next dental visit</p>
            <button className="mt-4 px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-xl hover:bg-emerald-700 transition-colors">
              Book Appointment
            </button>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-4">

          {/* Patient Info */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <h2 className="font-semibold text-gray-800 text-sm mb-4">Your Information</h2>
            <div className="space-y-3">
              {[
                { label: "Email", value: patient.email },
                { label: "Phone", value: patient.phone },
                { label: "Location", value: `${patient.city}, ${patient.province}` },
              ].map((info) => (
                <div key={info.label}>
                  <p className="text-xs text-gray-400">{info.label}</p>
                  <p className="text-sm text-gray-700 font-medium truncate">{info.value || "—"}</p>
                </div>
              ))}
              {patient.facebook_link && (
                <div>
                  <p className="text-xs text-gray-400">Facebook</p>
                  <a
                    href={patient.facebook_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:underline flex items-center gap-1 font-medium"
                  >
                    <FaFacebook size={14} />
                    View Profile
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Dental Records */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <IoDocumentTextOutline size={18} className="text-violet-600" />
                <h2 className="font-semibold text-gray-800 text-sm">Dental Records</h2>
              </div>
              <button className="text-xs text-emerald-600 hover:text-emerald-700 flex items-center gap-0.5 font-medium">
                View all <IoChevronForwardOutline size={14} />
              </button>
            </div>
            <div className="p-5 flex flex-col items-center justify-center py-8 text-center">
              <div className="w-12 h-12 bg-gray-50 rounded-xl flex items-center justify-center mb-2">
                <IoDocumentTextOutline size={22} className="text-gray-300" />
              </div>
              <p className="text-sm font-medium text-gray-500">No records yet</p>
              <p className="text-xs text-gray-400 mt-1">Records appear after your visit</p>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}