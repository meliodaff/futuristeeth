"use client";

import { useState } from "react";
import { FaCalendar, FaUsers, FaFileInvoice, FaClock } from "react-icons/fa";
import { Appointment, Patient, BillingRecord, StatsData } from "./types";
import StatsBar from "./StatsBar";
import AppointmentCard from "./AppointmentCard";
import PatientCard from "./PatientCard";
import BillingCard from "./BillingCard";

interface DashboardClientProps {
  appointments: Appointment[];
  patients: Patient[];
  outstandingBills: BillingRecord[];
  statsData: StatsData;
}

export default function DashboardClient({
  appointments,
  patients,
  outstandingBills,
  statsData,
}: DashboardClientProps) {
  const [activeTab, setActiveTab] = useState<
    "overview" | "appointments" | "patients" | "billing"
  >("overview");

  const tabs = [
    { id: "overview", label: "Overview", icon: FaCalendar },
    { id: "appointments", label: "Appointments", icon: FaClock },
    { id: "patients", label: "Patients", icon: FaUsers },
    { id: "billing", label: "Billing", icon: FaFileInvoice },
  ];

  const now = new Date();
  const greeting =
    now.getHours() < 12 ? "Good morning" : now.getHours() < 18 ? "Good afternoon" : "Good evening";
  const dateStr = now.toLocaleDateString("en-PH", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  return (
    <div className="space-y-5 p-6">

      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-gray-400 font-medium uppercase tracking-widest mb-1">{dateStr}</p>
          <h1 className="text-2xl font-bold text-gray-900">{greeting} 👋</h1>
          <p className="text-sm text-gray-500 mt-0.5">Here's what's happening today.</p>
        </div>
        <div className="hidden sm:flex items-center gap-2 bg-gray-900 text-white text-xs font-semibold px-3 py-2 rounded-xl">
          <FaCalendar className="text-gray-400" />
          <span>{appointments.length} upcoming</span>
        </div>
      </div>

      {/* Stats */}
      <StatsBar stats={statsData} />

      {/* Tab Panel */}
      <div className="rounded-xl bg-white border border-gray-200 shadow-sm overflow-hidden">

        {/* Tab Navigation */}
        <div className="flex border-b border-gray-100">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex flex-1 items-center justify-center gap-2 px-4 py-3.5 text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? "border-b-2 border-gray-900 text-gray-900 bg-gray-50"
                    : "text-gray-400 hover:text-gray-700 hover:bg-gray-50"
                }`}
              >
                <Icon className="text-base" />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="p-4">
          {activeTab === "overview" && (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {appointments.slice(0, 6).map((appointment) => (
                <AppointmentCard
                  key={appointment.appointment_id}
                  appointment={appointment}
                />
              ))}
              {appointments.length === 0 && (
                <div className="col-span-full rounded-lg bg-gray-50 border border-gray-100 p-8 text-center text-gray-400 text-sm">
                  No upcoming appointments today
                </div>
              )}
            </div>
          )}

          {activeTab === "appointments" && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                Upcoming Appointments
              </h2>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {appointments.length > 0 ? (
                  appointments.map((appointment) => (
                    <AppointmentCard
                      key={appointment.appointment_id}
                      appointment={appointment}
                    />
                  ))
                ) : (
                  <div className="col-span-full rounded-lg bg-gray-50 border border-gray-100 p-8 text-center text-gray-400 text-sm">
                    No upcoming appointments
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "patients" && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Patients</h2>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {patients.length > 0 ? (
                  patients.slice(0, 12).map((patient) => (
                    <PatientCard key={patient.patient_id} patient={patient} />
                  ))
                ) : (
                  <div className="col-span-full rounded-lg bg-gray-50 border border-gray-100 p-8 text-center text-gray-400 text-sm">
                    No patients found
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "billing" && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                Outstanding Bills
              </h2>
              <div className="space-y-3">
                {outstandingBills.length > 0 ? (
                  outstandingBills.map((bill) => (
                    <BillingCard key={bill.invoice_id} bill={bill} />
                  ))
                ) : (
                  <div className="rounded-lg bg-gray-50 border border-gray-100 p-8 text-center text-gray-400 text-sm">
                    No outstanding bills
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}