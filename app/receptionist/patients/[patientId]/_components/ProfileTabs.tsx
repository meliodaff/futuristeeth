"use client";

import { useEffect, useMemo, useState } from "react";

type TabKey = "personal" | "medical";

type ProfileTabsProps = {
  initialTab: string;
  patientName: string;
  birthDate: string;
  age: string;
  gender: string;
  contactNumber: string;
  email: string;
  emergencyContactName: string;
  emergencyContactNumber: string;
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
};

const tabs: Array<{ key: TabKey; label: string }> = [
  { key: "personal", label: "Personal Information" },
  { key: "medical", label: "Medical History" },
];

const isTabKey = (value: string): value is TabKey =>
  tabs.some((tab) => tab.key === value);

const formatEnumLabel = (value: string) =>
  value
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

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
  initialTab,
  patientName,
  birthDate,
  age,
  gender,
  contactNumber,
  email,
  emergencyContactName,
  emergencyContactNumber,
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
              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Full Name
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {patientName}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Date of Birth
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {birthDate}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Age
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">{age}</p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Gender
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {gender}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Contact Number
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {contactNumber}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Email Address
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900 break-all">
                  {email}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Emergency Contact Name
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {emergencyContactName}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Emergency Contact Number
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {emergencyContactNumber}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Registered Date
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {registeredDate}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow sm:col-span-2 lg:col-span-3">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Registered By
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {registeredBy}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Medical History</h2>
              {medicalHistoryUpdatedAt && medicalHistoryUpdatedAt !== "-" && (
                <p className="text-xs text-slate-400">Last updated: {medicalHistoryUpdatedAt}</p>
              )}
            </div>

            {/* Vitals row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Blood Type</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{bloodType || "-"}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Smoking Status</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{smokingStatus ? formatEnumLabel(smokingStatus) : "-"}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Alcohol Use</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{alcoholUse ? formatEnumLabel(alcoholUse) : "-"}</p>
              </div>
            </div>

            {/* Condition flags */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Conditions</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {([
                  ["Pregnant", isPregnant],
                  ["Diabetes", hasDiabetes],
                  ["Hypertension", hasHypertension],
                  ["Heart Disease", hasHeartDisease],
                  ["Bleeding Disorder", hasBleedingDisorder],
                ] as [string, boolean][]).map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 shadow">
                    <span className="text-sm text-slate-700">{label}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${value ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-500"}`}>
                      {value ? "Yes" : "No"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Text fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {([
                ["Allergies", allergies],
                ["Current Medications", medications],
                ["Other Conditions", medicalConditions],
                ["Past Illnesses", pastIllnesses],
                ["Previous Surgeries", previousSurgeries],
                ["General Notes", medicalNotes],
              ] as [string, string][]).map(([label, value]) => (
                <div key={label} className="rounded-lg border border-slate-200 bg-white p-4 shadow">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{label}</p>
                  <p className={`mt-1 text-sm whitespace-pre-wrap ${!value || value === "-" ? "text-slate-400" : "text-slate-900"}`}>
                    {value || "-"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}