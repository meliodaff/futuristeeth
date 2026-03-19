import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type PatientRow = {
  patient_id?: string;
  id?: string;
  display_id?: string | null;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  patient_name?: string | null;
  email?: string | null;
  phone?: string | null;
  contact_number?: string | null;
  created_at?: string | null;
};

const getPatientName = (patient: PatientRow) => {
  if (patient.patient_name) return patient.patient_name;

  const parts = [patient.first_name, patient.middle_name, patient.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return parts || "Unknown Patient";
};

const formatDate = (value?: string | null) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

export default async function ProfilePage() {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("patients")
    .select("*")
    .order("created_at", { ascending: false });

  const patients = ((data as PatientRow[] | null) ?? []).map((patient) => ({
    ...patient,
    _id: patient.patient_id || patient.id || "",
    _displayId: patient.display_id || "",
    _name: getPatientName(patient),
    _contact: patient.contact_number || patient.phone || "-",
  }));

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          Patient Profiles
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Select a patient to view profile tabs
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Failed to load patients: {error.message}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-180">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  Patient Name
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  Contact Number
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  Email Address
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  Registered Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {patients.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No patients found.
                  </td>
                </tr>
              ) : (
                patients.map((patient) => {
                  const profileHref = patient._id
                    ? `/doctor/patients/${patient._id}`
                    : "";

                  return (
                    <tr
                      key={patient._id || `${patient._name}-${patient.email}`}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50"
                    >
                      <td className="p-0 text-sm font-medium text-slate-900">
                        {patient._id ? (
                          <Link
                            href={profileHref}
                            className="block px-4 py-3 text-slate-900"
                          >
                            <div className="flex items-center gap-2">
                              <span>{patient._name}</span>
                              {patient._displayId && (
                                <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                  {patient._displayId}
                                </span>
                              )}
                            </div>
                          </Link>
                        ) : (
                          <span className="block px-4 py-3">
                            {patient._name}
                          </span>
                        )}
                      </td>
                      <td className="p-0 text-sm text-slate-700">
                        {patient._id ? (
                          <Link
                            href={profileHref}
                            className="block px-4 py-3 text-slate-700"
                          >
                            {patient._contact}
                          </Link>
                        ) : (
                          <span className="block px-4 py-3">
                            {patient._contact}
                          </span>
                        )}
                      </td>
                      <td className="p-0 text-sm text-slate-700">
                        {patient._id ? (
                          <Link
                            href={profileHref}
                            className="block px-4 py-3 text-slate-700"
                          >
                            {patient.email || "-"}
                          </Link>
                        ) : (
                          <span className="block px-4 py-3">
                            {patient.email || "-"}
                          </span>
                        )}
                      </td>
                      <td className="p-0 text-sm text-slate-700">
                        {patient._id ? (
                          <Link
                            href={profileHref}
                            className="block px-4 py-3 text-slate-700"
                          >
                            {formatDate(patient.created_at)}
                          </Link>
                        ) : (
                          <span className="block px-4 py-3">
                            {formatDate(patient.created_at)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {patient._id ? (
                          <Link
                            href={profileHref}
                            className="inline-flex items-center rounded-md border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            {patient._displayId
                              ? `View ${patient._displayId}`
                              : "View Profile"}
                          </Link>
                        ) : (
                          <span className="text-amber-700">Unavailable</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
