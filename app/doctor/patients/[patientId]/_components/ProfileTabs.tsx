"use client";

import { useEffect, useMemo, useState } from "react";
import MedicalHistoryTab from "./MedicalHistoryTab";
import AppointmentsTab from "./AppointmentsTab";
import PrescriptionsTab from "./PrescriptionsTab";
import BillingTab from "./BillingTab";
import FilesTab from "./FilesTab";
import OralChartTab from "@/app/doctor/_components/OralChartTab";

type TabKey =
  | "personal"
  | "medical"
  | "appointments"
  | "oral-chart"
  | "prescriptions"
  | "billing"
  | "files";

type ProfileTabsProps = {
  patientId: string;
  medicalPatientId: string;
  currentDoctorId: string;
  initialTab: string;
  patientName: string;
  birthDate: string;
  age: string;
  gender: string;
  occupation: string;
  religion: string;
  contactNumber: string;
  email: string;
  emergencyContactName: string;
  emergencyContactNumber: string;
  emergencyContactRel: string;
  registeredDate: string;
  registeredBy: string;
  bloodType: string;
  allergies: string;
  medications: string;
  medicalConditions: string;
  smokingStatus: string;
  alcoholUse: string;
  medicalNotes: string;
  pastIllnesses: string;
  previousSurgeries: string;
  isPregnant: boolean;
  hasDiabetes: boolean;
  hasHypertension: boolean;
  hasHeartDisease: boolean;
  hasBleedingDisorder: boolean;
  medicalHistoryUpdatedAt: string;
  appointments: Array<{
    appointmentId: string;
    appointmentDisplayId: string;
    appointmentDate: string;
    appointmentTime: string;
    appointmentType: string;
    status: string;
    reason: string;
    receptionistNotes: string;
    durationMinutes: number | null;
  }>;
  prescriptions: Array<{
    prescriptionId: string;
    prescriptionDisplayId: string;
    medication: string;
    dosage: string;
    frequency: string;
    duration?: string;
    quantity?: string;
    instructions: string;
    notes: string;
    status: string;
    prescribedDate: string;
  }>;
  billing: Array<{
    displayId: string;
    billId: string;
    appointmentId: string;
    totalAmount: number;
    amountPaid: number;
    balance: number;
    paymentStatus: string;
    issuedDate: string;
    dueDate: string;
  }>;
  treatments: Array<{
    displayId: string;
    treatmentId: string;
    treatmentDate: string;
    appointmentId: string;
    teethTreated: string;
    procedure: string;
    doctor: string;
    cost: number;
    notes: string;
    clinicalNote: string;
  }>;
  oralChart: {
    chartId: string;
    displayId: string;
    numberingSystem: string;
    notes: string;
    examDate: string;
    periodontalStatus: string;
    occlusionClassification: string;
    overjetMm: number | null;
    overbiteMm: number | null;
    midlineDeviationMm: number | null;
    hasCrossbite: boolean;
    applianceOrthodontic: boolean;
    applianceStayplate: boolean;
    applianceOther: string;
    tmdClenching: boolean;
    tmdClicking: boolean;
    tmdTrismus: boolean;
    tmdMuscleSpasm: boolean;
    intraoralNotes: string;
    updatedAt: string;
  } | null;
  oralTeeth: Array<{
    toothRecordId: string;
    toothCode: number | null;
    isPrimary: boolean;
    notes: string;
  }>;
  oralSurfaceConditions: Array<{
    toothRecordId: string;
    surface: string;
    condition: string;
    fillingMaterial: string;
  }>;
  oralProcedures: Array<{
    toothRecordId: string;
    surface: string;
    fillingMaterial: string;
    fillingQuantity: number | null;
    treatmentId: string;
    treatmentName: string;
    performedAt: string;
  }>;
  oralFindings: Array<{
    toothCode: number | null;
    surface: string;
    code: string;
    note: string;
  }>;
};

const tabs: Array<{ key: TabKey; label: string }> = [
  { key: "personal", label: "Personal Information" },
  { key: "medical", label: "Medical History" },
  { key: "appointments", label: "Appointments" },
  { key: "oral-chart", label: "Oral Chart" },
  { key: "prescriptions", label: "Prescriptions" },
  { key: "billing", label: "Billing" },
  { key: "files", label: "Files" },
];

const isTabKey = (value: string): value is TabKey =>
  tabs.some((tab) => tab.key === value);

function TabContentSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-6 w-48 rounded bg-slate-200" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="rounded-lg border border-slate-200 bg-white p-4"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-3 h-4 w-36 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ProfileTabs({
  patientId,
  medicalPatientId,
  currentDoctorId,
  initialTab,
  patientName,
  birthDate,
  age,
  gender,
  occupation,
  religion,
  contactNumber,
  email,
  emergencyContactName,
  emergencyContactNumber,
  emergencyContactRel,
  registeredDate,
  registeredBy,
  bloodType,
  allergies,
  medications,
  medicalConditions,
  smokingStatus,
  alcoholUse,
  medicalNotes,
  pastIllnesses,
  previousSurgeries,
  isPregnant,
  hasDiabetes,
  hasHypertension,
  hasHeartDisease,
  hasBleedingDisorder,
  medicalHistoryUpdatedAt,
  appointments,
  prescriptions,
  billing,
  treatments,
  oralChart,
  oralTeeth,
  oralSurfaceConditions,
  oralProcedures,
  oralFindings,
}: ProfileTabsProps) {
  const normalizedInitialTab = useMemo<TabKey>(
    () => (isTabKey(initialTab) ? initialTab : "personal"),
    [initialTab],
  );

  const [activeTab, setActiveTab] = useState<TabKey>(normalizedInitialTab);
  const [showTransitionSkeleton, setShowTransitionSkeleton] = useState(false);

  useEffect(() => {
    setActiveTab(normalizedInitialTab);
  }, [normalizedInitialTab]);

  // Keep URL in sync without triggering server re-render.
  useEffect(() => {
    const url = new URL(window.location.href);

    if (activeTab === "personal") {
      url.searchParams.delete("tab");
    } else {
      url.searchParams.set("tab", activeTab);
    }

    window.history.replaceState({}, "", url.toString());
  }, [activeTab]);

  const handleTabClick = (nextTab: TabKey) => {
    if (nextTab === activeTab) return;

    setShowTransitionSkeleton(true);
    setActiveTab(nextTab);

    window.setTimeout(() => {
      setShowTransitionSkeleton(false);
    }, 120);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm">
      <div className="border-b border-slate-200 px-3 sm:px-5 py-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          {tabs.map((item) => {
            const isActive = activeTab === item.key;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleTabClick(item.key)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
                aria-current={isActive ? "page" : undefined}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 sm:p-6">
        {showTransitionSkeleton ? (
          <TabContentSkeleton />
        ) : activeTab === "personal" ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Personal Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Full Name
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {patientName}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Date of Birth
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {birthDate}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Age
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">{age}</p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Gender
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {gender}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Occupation
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {occupation}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Religion
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {religion}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Contact Number
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {contactNumber}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Email Address
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900 break-all">
                  {email}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Emergency Contact Name
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {emergencyContactName}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Emergency Contact Number
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {emergencyContactNumber}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Emergency Contact Relation
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {emergencyContactRel}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Registered Date
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {registeredDate}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 sm:col-span-2 lg:col-span-3">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Registered By
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {registeredBy}
                </p>
              </div>
            </div>
          </div>
        ) : activeTab === "medical" ? (
          <MedicalHistoryTab
            patientId={medicalPatientId}
            patientName={patientName}
            initialDoctorId={currentDoctorId}
            bloodType={bloodType}
            allergies={allergies}
            medications={medications}
            medicalConditions={medicalConditions}
            smokingStatus={smokingStatus}
            alcoholUse={alcoholUse}
            medicalNotes={medicalNotes}
            pastIllnesses={pastIllnesses}
            previousSurgeries={previousSurgeries}
            isPregnant={isPregnant}
            hasDiabetes={hasDiabetes}
            hasHypertension={hasHypertension}
            hasHeartDisease={hasHeartDisease}
            hasBleedingDisorder={hasBleedingDisorder}
            medicalHistoryUpdatedAt={medicalHistoryUpdatedAt}
            treatments={treatments}
          />
        ) : activeTab === "appointments" ? (
          <AppointmentsTab appointments={appointments} />
        ) : activeTab === "prescriptions" ? (
          <PrescriptionsTab
            patientId={medicalPatientId}
            prescriptions={prescriptions.map((item) => ({
              ...item,
              duration: item.duration || "-",
              quantity: item.quantity || "-",
            }))}
          />
        ) : activeTab === "oral-chart" ? (
          <OralChartTab
            patientId={medicalPatientId}
            oralChart={oralChart}
            oralTeeth={oralTeeth}
            oralSurfaceConditions={oralSurfaceConditions}
            oralProcedures={oralProcedures}
            oralFindings={oralFindings}
          />
        ) : activeTab === "billing" ? (
          <BillingTab billing={billing} />
        ) : (
          <FilesTab
            patientId={medicalPatientId}
            appointments={appointments.map((a) => ({
              appointmentId: a.appointmentId,
              appointmentDisplayId: a.appointmentDisplayId,
              appointmentDate: a.appointmentDate,
              appointmentType: a.appointmentType,
            }))}
            treatments={treatments.map((t) => ({
              treatmentId: t.treatmentId,
              treatmentDate: t.treatmentDate,
              procedure: t.procedure,
              displayId: t.displayId,
            }))}
          />
        )}
      </div>

      <input type="hidden" value={patientId} readOnly aria-hidden="true" />
    </div>
  );
}
