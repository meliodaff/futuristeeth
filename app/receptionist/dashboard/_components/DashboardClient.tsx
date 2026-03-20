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
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-teal-50 to-white p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900">Receptionist Dashboard</h1>
          <p className="mt-2 text-lg text-gray-600">
            Manage appointments, patients, and billing
          </p>
        </div>

        {/* Stats Bar */}
        <StatsBar stats={statsData} />

        {/* Tab Navigation */}
        <div className="rounded-lg bg-white shadow-sm">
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
                  className={`flex flex-1 items-center justify-center gap-2 px-4 py-4 text-sm font-medium transition-all ${
                    activeTab === tab.id
                      ? "border-b-2 border-teal-500 text-teal-600 bg-teal-50"
                      : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  <Icon className="text-lg" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <div className="p-6">
            {activeTab === "overview" && (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {appointments.slice(0, 6).map((appointment) => (
                  <AppointmentCard
                    key={appointment.appointment_id}
                    appointment={appointment}
                  />
                ))}
              </div>
            )}

            {activeTab === "appointments" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-gray-900">
                  Upcoming Appointments
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {appointments.length > 0 ? (
                    appointments.map((appointment) => (
                      <AppointmentCard
                        key={appointment.appointment_id}
                        appointment={appointment}
                      />
                    ))
                  ) : (
                    <div className="col-span-full rounded-lg bg-teal-50 p-8 text-center text-gray-600">
                      No upcoming appointments
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "patients" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-gray-900">Patients</h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {patients.length > 0 ? (
                    patients.slice(0, 12).map((patient) => (
                      <PatientCard key={patient.patient_id} patient={patient} />
                    ))
                  ) : (
                    <div className="col-span-full rounded-lg bg-teal-50 p-8 text-center text-gray-600">
                      No patients found
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "billing" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-gray-900">
                  Outstanding Bills
                </h2>
                <div className="space-y-4">
                  {outstandingBills.length > 0 ? (
                    outstandingBills.map((bill) => (
                      <BillingCard key={bill.invoice_id} bill={bill} />
                    ))
                  ) : (
                    <div className="rounded-lg bg-teal-50 p-8 text-center text-gray-600">
                      No outstanding bills
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
