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

const PATIENTS_CACHE_TTL_MS = 60_000;
const patientsCache = new Map<
  string,
  { expiresAt: number; data: PatientRow[] }
>();
const patientsRequestInFlight = new Map<string, Promise<PatientRow[]>>();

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

export default async function ReceptionistPatientsPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const cacheKey = `receptionist-patients|${user?.id || "anonymous"}`;
  const now = Date.now();
  const cachedPatients = patientsCache.get(cacheKey);

  let data: PatientRow[] = [];
  let errorMessage: string | null = null;

  if (cachedPatients && cachedPatients.expiresAt > now) {
    data = cachedPatients.data;
  } else {
    if (!patientsRequestInFlight.has(cacheKey)) {
      const request = (async () => {
        const { data: freshData, error } = await supabase
          .from("patients")
          .select("*")
          .order("created_at", { ascending: false });

        if (error) {
          throw error;
        }

        return (freshData as PatientRow[] | null) ?? [];
      })();

      patientsRequestInFlight.set(cacheKey, request);
      request.finally(() => {
        patientsRequestInFlight.delete(cacheKey);
      });
    }

    try {
      data = await patientsRequestInFlight.get(cacheKey)!;
      patientsCache.set(cacheKey, {
        expiresAt: Date.now() + PATIENTS_CACHE_TTL_MS,
        data,
      });

      if (patientsCache.size > 200) {
        for (const [key, value] of patientsCache.entries()) {
          if (value.expiresAt <= Date.now()) {
            patientsCache.delete(key);
          }
        }
      }
    } catch (error) {
      errorMessage =
        error instanceof Error ? error.message : "Failed to load patients.";
      data = cachedPatients?.data ?? [];
    }
  }

  const patients = data.map((patient) => ({
    ...patient,
    _id: patient.patient_id || patient.id || "",
    _displayId: patient.display_id || "",
    _name: getPatientName(patient),
    _contact: patient.contact_number || patient.phone || "-",
  }));

  return (
    <div className="space-y-4 sm:space-y-6 p-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-emerald-900">
          Patients
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Select a patient to view their profile
        </p>
      </div>

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Failed to load patients: {errorMessage}
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  Patient ID
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  Patient Name
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  Contact Number
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  Email Address
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  Registered Date
                </th>
              </tr>
            </thead>
            <tbody>
              {patients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-gray-500">
                    No patients found.
                  </td>
                </tr>
              ) : (
                patients.map((patient) => {
                  const href = patient._id
                    ? `/receptionist/patients/${patient._id}`
                    : "";

                  return (
                    <tr
                      key={patient._id || patient._name}
                      className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors"
                    >
                      <td className="p-0 text-sm text-gray-600">
                        {href ? (
                          <Link href={href} className="block px-4 py-3">{patient._displayId || "-"}</Link>
                        ) : (
                          <span className="block px-4 py-3">{patient._displayId || "-"}</span>
                        )}
                      </td>
                      <td className="p-0 text-sm font-medium text-gray-900">
                        {href ? (
                          <Link href={href} className="block px-4 py-3 text-teal-700 hover:text-teal-900 font-semibold">
                            {patient._name}
                          </Link>
                        ) : (
                          <span className="block px-4 py-3">{patient._name}</span>
                        )}
                      </td>
                      <td className="p-0 text-sm text-gray-600">
                        {href ? (
                          <Link href={href} className="block px-4 py-3">{patient._contact}</Link>
                        ) : (
                          <span className="block px-4 py-3">{patient._contact}</span>
                        )}
                      </td>
                      <td className="p-0 text-sm text-gray-600">
                        {href ? (
                          <Link href={href} className="block px-4 py-3">{patient.email || "-"}</Link>
                        ) : (
                          <span className="block px-4 py-3">{patient.email || "-"}</span>
                        )}
                      </td>
                      <td className="p-0 text-sm text-gray-600">
                        {href ? (
                          <Link href={href} className="block px-4 py-3">{formatDate(patient.created_at)}</Link>
                        ) : (
                          <span className="block px-4 py-3">{formatDate(patient.created_at)}</span>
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