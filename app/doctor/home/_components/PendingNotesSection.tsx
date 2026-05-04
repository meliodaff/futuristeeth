import { createServerSupabaseClient } from "@/lib/supabase/server";
import PendingNotes from "./PendingNotes";

type Props = {
  clinicToday: string;
  scope: "mine" | "all";
  canViewAllDoctors: boolean;
  doctorId: string;
  refreshKey?: string;
  cacheVersion?: string;
};

type PendingNoteRow = {
  appointment_id: string;
  appointment_date: string;
  patient_name: string;
  patient_display_id?: string | null;
  appointment_display_id?: string | null;
  appointment_type: string;
  appointment_time: string;
};

const PENDING_NOTES_TTL_MS = 60_000;
const pendingNotesCache = new Map<
  string,
  { expiresAt: number; data: PendingNoteRow[] }
>();
const pendingNotesRequestInFlight = new Map<string, Promise<PendingNoteRow[]>>();

export default async function PendingNotesSection({
  clinicToday,
  scope,
  canViewAllDoctors,
  doctorId,
  refreshKey,
  cacheVersion,
}: Props) {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const cacheKey = [
    user?.id || "anonymous",
    clinicToday,
    scope,
    canViewAllDoctors ? "all" : "restricted",
    doctorId || "none",
    cacheVersion || "v0",
  ].join("|");

  const cached = pendingNotesCache.get(cacheKey);
  const shouldBypassCache = Boolean(refreshKey);

  if (!shouldBypassCache && cached && cached.expiresAt > Date.now()) {
    return <PendingNotes appointments={cached.data} />;
  }

  if (!pendingNotesRequestInFlight.has(cacheKey)) {
    const request = (async () => {
      const capitalize = (value?: string | null) => {
        const raw = String(value || "").trim();
        if (!raw) return "";
        return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
      };

      const resolvePatient = (
        patient:
          | {
              first_name?: string | null;
              last_name?: string | null;
              display_id?: string | null;
            }
          | Array<{
              first_name?: string | null;
              last_name?: string | null;
              display_id?: string | null;
            }>
          | null
          | undefined,
      ) => (Array.isArray(patient) ? patient[0] : patient) ?? null;

      const pendingNotesQuery = supabase
        .from("appointments")
        .select(
          "appointment_id, appointment_date, display_id, type, appointment_time, patients(first_name, last_name, display_id), doctor_notes(note_text)",
        )
        .eq("status", "completed")
        .eq("doctor_id", doctorId)
        .order("appointment_date", { ascending: false })
        .order("appointment_time", { ascending: false })
        .limit(50);

      const { data: pendingNotesList = [] } = await pendingNotesQuery;

      return (pendingNotesList || [])
        .filter(
          (apt: any) =>
            !apt.doctor_notes ||
            apt.doctor_notes.length === 0 ||
            apt.doctor_notes.some((note: any) => !note.note_text),
        )
        .map((apt: any) => {
          const patient = resolvePatient(apt.patients);

          return {
            appointment_id: apt.appointment_id,
            appointment_date: apt.appointment_date,
            appointment_display_id: String(apt.display_id || "").trim() || null,
            patient_name:
              [capitalize(patient?.first_name), capitalize(patient?.last_name)]
                .filter(Boolean)
                .join(" ") || "Unknown Patient",
            patient_display_id: String(patient?.display_id || "").trim() || null,
            appointment_type: apt.type,
            appointment_time: apt.appointment_time,
          };
        }) as PendingNoteRow[];
    })();

    pendingNotesRequestInFlight.set(cacheKey, request);
    request.finally(() => {
      pendingNotesRequestInFlight.delete(cacheKey);
    });
  }

  const appointmentsNeedingNotes =
    (await pendingNotesRequestInFlight.get(cacheKey)) || [];

  pendingNotesCache.set(cacheKey, {
    expiresAt: Date.now() + PENDING_NOTES_TTL_MS,
    data: appointmentsNeedingNotes,
  });

  if (pendingNotesCache.size > 200) {
    for (const [key, value] of pendingNotesCache.entries()) {
      if (value.expiresAt <= Date.now()) {
        pendingNotesCache.delete(key);
      }
    }
  }

  return <PendingNotes appointments={appointmentsNeedingNotes} />;
}
