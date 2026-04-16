import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import MobilePageShell from "../_components/MobilePageShell";
import MobileNavButton from "../_components/MobileNavButton";
import TreatmentRecordsClient, {
  TreatmentRecordView,
} from "./_components/TreatmentRecordsClient";

type TreatmentRow = {
  treatment_id: string;
  display_id: string | null;
  treatment_name: string | null;
  description: string | null;
  tooth_codes: string[] | null;
  surfaces: string[] | null;
  cost: number | null;
  duration_minutes: number | null;
  notes: string | null;
  performed_at: string | null;
  appointments:
    | {
        display_id: string | null;
        appointment_date: string | null;
        appointment_time: string | null;
        duration_minutes: number | null;
        type: string | null;
      }
    | Array<{
        display_id: string | null;
        appointment_date: string | null;
        appointment_time: string | null;
        duration_minutes: number | null;
        type: string | null;
      }>
    | null;
  doctors:
    | {
        first_name: string | null;
        last_name: string | null;
      }
    | Array<{
        first_name: string | null;
        last_name: string | null;
      }>
    | null;
};

const getSingleRelation = <T,>(
  relation: T | T[] | null | undefined,
): T | null => {
  if (!relation) return null;
  return Array.isArray(relation) ? (relation[0] ?? null) : relation;
};

export default async function PatientTreatmentRecordsPage() {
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

  const { data: treatments, error: treatmentsError } = await supabase
    .from("treatments")
    .select(
      `
      treatment_id,
      display_id,
      treatment_name,
      description,
      tooth_codes,
      surfaces,
      cost,
      duration_minutes,
      notes,
      performed_at,
      appointments (
        display_id,
        appointment_date,
        appointment_time,
        duration_minutes,
        type
      ),
      doctors (
        first_name,
        last_name
      )
    `,
    )
    .eq("patient_id", patientData.patient_id)
    .order("performed_at", { ascending: false, nullsFirst: false });

  const rows: TreatmentRecordView[] = (
    (treatments as TreatmentRow[] | null) ?? []
  ).map((row) => {
    const appointment = getSingleRelation(row.appointments);
    const doctor = getSingleRelation(row.doctors);

    const doctorName = [doctor?.first_name, doctor?.last_name]
      .filter(Boolean)
      .join(" ");

    return {
      treatmentId: row.treatment_id,
      displayId: row.display_id,
      treatmentName: row.treatment_name,
      description: row.description,
      toothCodes: Array.isArray(row.tooth_codes) ? row.tooth_codes : [],
      surfaces: Array.isArray(row.surfaces) ? row.surfaces : [],
      cost: row.cost,
      durationMinutes: row.duration_minutes,
      notes: row.notes,
      performedAt: row.performed_at,
      appointmentDisplayId: appointment?.display_id ?? null,
      appointmentType: appointment?.type ?? null,
      appointmentDate: appointment?.appointment_date ?? null,
      appointmentTime: appointment?.appointment_time ?? null,
      appointmentDurationMinutes: appointment?.duration_minutes ?? null,
      doctorName,
    };
  });

  return (
    <div className="max-w-full overflow-x-clip">
      <MobilePageShell
        id="patient-treatment-records-shell"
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
              Treatment Records
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm md:text-base">
              Review procedures, treated teeth, costs, and doctor notes from
              your completed care history.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <MobileNavButton
              href="/patient/records"
              targetId="patient-treatment-records-shell"
              direction="back"
              className="inline-flex rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-700 ring-1 ring-[#c8dbdd] transition hover:bg-slate-50"
            >
              Back to Records
            </MobileNavButton>
            <MobileNavButton
              href="/patient/appointment"
              targetId="patient-treatment-records-shell"
              className="inline-flex rounded-xl bg-gradient-to-r from-[#045458] to-[#0a6b70] px-4 py-2.5 text-xs font-bold text-white transition hover:shadow-md"
            >
              Open Appointments
            </MobileNavButton>
          </div>

          {treatmentsError ? (
            <div className="rounded-2xl border-l-4 border-rose-400 bg-rose-50 p-4 shadow-sm sm:p-6">
              <h3 className="text-sm font-bold text-rose-900 sm:text-base">
                Failed to Load Treatment Records
              </h3>
              <p className="mt-1 text-xs text-rose-700 sm:text-sm">
                {treatmentsError.message}
              </p>
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#c8dbdd] bg-white/60 p-8 text-center sm:p-12">
              <h3 className="text-sm font-bold text-slate-700 sm:text-base">
                No treatment records yet
              </h3>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Your treatment history will appear here once procedures are
                completed and recorded by your doctor.
              </p>
            </div>
          ) : (
            <TreatmentRecordsClient
              patientId={patientData.patient_id}
              initialRows={rows}
            />
          )}
        </div>
      </MobilePageShell>
    </div>
  );
}
