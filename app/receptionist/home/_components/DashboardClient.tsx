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

  return (
    <div className="space-y-4 p-6">

      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-emerald-900">
          Receptionist Dashboard
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage appointments, patients, and billing
        </p>
      </div>

      {/* Stats Bar */}
      <StatsBar stats={statsData} />

      {/* Tab Panel */}
      <div className="rounded-lg bg-white border border-gray-200 shadow-sm overflow-hidden">

        {/* Tab Navigation */}
        <div className="flex border-b border-gray-200">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() =>
                  setActiveTab(
                    tab.id as
                      | "overview"
                      | "appointments"
                      | "patients"
                      | "billing",
                  )
                }
                className={`flex flex-1 items-center justify-center gap-2 px-4 py-3.5 text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? "border-b-2 border-teal-500 text-teal-600 bg-teal-50"
                    : "text-gray-500 hover:text-gray-800 hover:bg-gray-50"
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
            </div>
          )}

          {activeTab === "appointments" && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-emerald-900">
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
                  <div className="col-span-full rounded-lg bg-teal-50 border border-teal-100 p-8 text-center text-gray-500 text-sm">
                    No upcoming appointments
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "patients" && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-emerald-900">Patients</h2>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {patients.length > 0 ? (
                  patients.slice(0, 12).map((patient) => (
                    <PatientCard key={patient.patient_id} patient={patient} />
                  ))
                ) : (
                  <div className="col-span-full rounded-lg bg-teal-50 border border-teal-100 p-8 text-center text-gray-500 text-sm">
                    No patients found
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "billing" && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-emerald-900">
                Outstanding Bills
              </h2>
              <div className="space-y-3">
                {outstandingBills.length > 0 ? (
                  outstandingBills.map((bill) => (
                    <BillingCard key={bill.invoice_id} bill={bill} />
                  ))
                ) : (
                  <div className="rounded-lg bg-teal-50 border border-teal-100 p-8 text-center text-gray-500 text-sm">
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