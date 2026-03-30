import { createServerSupabaseClient } from "@/lib/supabase/server";
import PendingNotes from "./PendingNotes";

type Props = {
  clinicToday: string;
  scope: "mine" | "all";
  canViewAllDoctors: boolean;
  doctorId: string;
};

type PendingNoteRow = {
  appointment_id: string;
  patient_name: string;
  appointment_type: string;
  appointment_time: string;
};

const PENDING_NOTES_TTL_MS = 30_000;
const pendingNotesCache = new Map<
  string,
  { expiresAt: number; data: PendingNoteRow[] }
>();

export default async function PendingNotesSection({
  clinicToday,
  scope,
  canViewAllDoctors,
  doctorId,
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
  ].join("|");

  const cached = pendingNotesCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return <PendingNotes appointments={cached.data} />;
  }

  const pendingNotesQuery = supabase
    .from("appointments")
    .select(
      "appointment_id, type, appointment_time, patients(first_name), doctor_notes(note_text)",
    )
    .eq("status", "completed")
    .eq("appointment_date", clinicToday)
    .limit(50);

  if (!canViewAllDoctors || scope === "mine") {
    pendingNotesQuery.eq("doctor_id", doctorId);
  }

  const { data: pendingNotesList = [] } = await pendingNotesQuery;

  const appointmentsNeedingNotes: PendingNoteRow[] = (pendingNotesList || [])
    .filter(
      (apt: any) =>
        !apt.doctor_notes ||
        apt.doctor_notes.length === 0 ||
        apt.doctor_notes.some((note: any) => !note.note_text),
    )
    .map((apt: any) => ({
      appointment_id: apt.appointment_id,
      patient_name: apt.patients?.first_name || "Unknown Patient",
      appointment_type: apt.type,
      appointment_time: apt.appointment_time,
    }));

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
