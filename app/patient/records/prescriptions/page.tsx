import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import MobilePageShell from "../_components/MobilePageShell";
import MobileNavButton from "../_components/MobileNavButton";
import PrescriptionsClient, {
  type PatientPrescriptionView,
} from "./_components/PrescriptionsClient";

type PrescriptionRow = {
  prescription_id?: string | null;
  display_id?: string | null;
  patient_id?: string | null;
  appointment_id?: string | null;
  medication_name?: string | null;
  generic_name?: string | null;
  dosage?: string | null;
  frequency?: string | null;
  duration?: string | null;
  quantity?: number | string | null;
  instructions?: string | null;
  notes?: string | null;
  status?: string | null;
  prescribed_at?: string | null;
  appointments?:
    | {
        display_id?: string | null;
      }
    | Array<{
        display_id?: string | null;
      }>
    | null;
};

type AppointmentKeyRow = {
  appointment_id?: string | null;
};

const getSingleRelation = <T,>(
  relation: T | T[] | null | undefined,
): T | null => {
  if (!relation) return null;
  return Array.isArray(relation) ? (relation[0] ?? null) : relation;
};

const normalizeValue = (value: unknown) => {
  if (value === null || value === undefined) return "";
  return String(value).trim();
};

const toTitleLabel = (value: string | null | undefined) => {
  const source = String(value || "").trim();
  if (!source) return "-";

  return source
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
};

const toPrescriptionView = (row: PrescriptionRow): PatientPrescriptionView => {
  const appointment = getSingleRelation(row.appointments);

  const medication =
    normalizeValue(row.medication_name) ||
    normalizeValue(row.generic_name) ||
    "-";

  const dosage = normalizeValue(row.dosage) || "-";

  const quantityValue = row.quantity;
  const quantity =
    quantityValue === null || quantityValue === undefined
      ? "-"
      : String(quantityValue);

  return {
    prescriptionId: String(row.prescription_id || ""),
    prescriptionDisplayId:
      normalizeValue(row.display_id) || normalizeValue(row.prescription_id) ||
      "Prescription",
    medication,
    dosage,
    frequency: normalizeValue(row.frequency) || "-",
    duration: normalizeValue(row.duration) || "-",
    quantity,
    instructions: normalizeValue(row.instructions) || "-",
    notes: normalizeValue(row.notes) || "-",
    status: toTitleLabel(normalizeValue(row.status) || "active"),
    prescribedDate: normalizeValue(row.prescribed_at),
    appointmentDisplayId: appointment?.display_id
      ? String(appointment.display_id)
      : null,
  };
};

export default async function PatientPrescriptionsPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: patientData } = await supabase
    .from("patients")
    .select("patient_id")
    .eq("user_id", user.id)
    .single();

  if (!patientData) {
    redirect("/login");
  }

  const patientId = String(patientData.patient_id || "");

  const { data, error } = await supabase
    .from("prescriptions")
    .select(
      "prescription_id, display_id, patient_id, appointment_id, medication_name, generic_name, dosage, frequency, duration, quantity, instructions, notes, status, prescribed_at, appointments(display_id)",
    )
    .eq("patient_id", patientId)
    .order("prescribed_at", { ascending: false, nullsFirst: false });

  let prescriptionsErrorMessage: string | null = error ? error.message : null;
  let rows = (data as PrescriptionRow[] | null) ?? [];

  if (rows.length === 0) {
    const { data: appointments } = await supabase
      .from("appointments")
      .select("appointment_id")
      .eq("patient_id", patientId)
      .order("appointment_date", { ascending: false });

    const appointmentIds = ((appointments as AppointmentKeyRow[] | null) ?? [])
      .map((row) => row.appointment_id)
      .filter((value): value is string => Boolean(value));

    if (appointmentIds.length > 0) {
      const fallback = await supabase
        .from("prescriptions")
        .select(
          "prescription_id, display_id, patient_id, appointment_id, medication_name, generic_name, dosage, frequency, duration, quantity, instructions, notes, status, prescribed_at, appointments(display_id)",
        )
        .in("appointment_id", appointmentIds)
        .order("prescribed_at", { ascending: false, nullsFirst: false });

      if (fallback.error) {
        prescriptionsErrorMessage = fallback.error.message;
      } else {
        prescriptionsErrorMessage = null;
        rows = (fallback.data as PrescriptionRow[] | null) ?? [];
      }
    }
  }

  const dedupedRows = rows.filter((row, index, arr) => {
    const rowId = String(row.prescription_id || "");
    if (!rowId) return true;
    return (
      arr.findIndex((item) => String(item.prescription_id || "") === rowId) ===
      index
    );
  });

  const prescriptionViews = dedupedRows.map(toPrescriptionView);

  return (
    <div className="max-w-full overflow-x-clip">
      <MobilePageShell
        id="patient-prescriptions-shell"
        className="relative min-h-screen max-w-full overflow-x-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] p-4 font-['Sora',_'Nunito_Sans',_sans-serif] sm:p-6 lg:p-8"
      >
        <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#ffcd08]/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-24 h-56 w-56 rounded-full bg-[#045458]/20 blur-3xl" />

        <div className="relative mx-auto w-full max-w-5xl min-w-0 space-y-6 overflow-x-hidden sm:space-y-8">
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#045458]/70">
              Patient Records
            </p>
            <h1 className="text-2xl font-black tracking-tight text-slate-800 sm:text-3xl">
              Prescription Records
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm md:text-base">
              Review prescribed medications, dosage plans, and instructions from
              your care visits.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <MobileNavButton
              href="/patient/records"
              targetId="patient-prescriptions-shell"
              direction="back"
              className="inline-flex rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-700 ring-1 ring-[#c8dbdd] transition hover:bg-slate-50"
            >
              Back to Records
            </MobileNavButton>
            <MobileNavButton
              href="/patient/appointment"
              targetId="patient-prescriptions-shell"
              className="inline-flex rounded-xl bg-gradient-to-r from-[#045458] to-[#0a6b70] px-4 py-2.5 text-xs font-bold text-white transition hover:shadow-md"
            >
              Open Appointments
            </MobileNavButton>
          </div>

          {prescriptionsErrorMessage ? (
            <div className="rounded-2xl border-l-4 border-rose-400 bg-rose-50 p-4 shadow-sm sm:p-6">
              <h3 className="text-sm font-bold text-rose-900 sm:text-base">
                Failed to Load Prescriptions
              </h3>
              <p className="mt-1 text-xs text-rose-700 sm:text-sm">
                {prescriptionsErrorMessage}
              </p>
            </div>
          ) : prescriptionViews.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#c8dbdd] bg-white/60 p-8 text-center sm:p-12">
              <h3 className="text-sm font-bold text-slate-700 sm:text-base">
                No prescription records yet
              </h3>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Prescriptions will appear here once your doctor records your
                medication plan.
              </p>
            </div>
          ) : (
            <PrescriptionsClient
              patientId={patientId}
              initialRows={prescriptionViews}
            />
          )}
        </div>
      </MobilePageShell>
    </div>
  );
}
