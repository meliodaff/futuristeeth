import { getCurrentUser } from "@/app/actions/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function PendingNotesSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-amber-200 bg-amber-50 p-4">
      <div className="h-4 w-56 rounded bg-amber-200" />
      <div className="mt-3 h-3 w-full rounded bg-amber-100" />
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div>
      <div className="mb-3 h-6 w-52 animate-pulse rounded bg-slate-200" />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse rounded-lg border border-slate-200 bg-white p-3"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-2 h-7 w-14 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-4">
      <div className="h-5 w-40 rounded bg-slate-200" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="grid grid-cols-12 gap-2">
            <div className="col-span-3 h-4 rounded bg-slate-200" />
            <div className="col-span-4 h-4 rounded bg-slate-200" />
            <div className="col-span-3 h-4 rounded bg-slate-200" />
            <div className="col-span-2 h-4 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    </div>
  );
}

function NextAppointmentSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-4">
      <div className="h-5 w-32 rounded bg-slate-200" />
      <div className="mt-4 space-y-3">
        <div className="h-4 w-40 rounded bg-slate-200" />
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="h-4 w-24 rounded bg-slate-200" />
      </div>
    </div>
  );
}

function BillsSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-4">
      <div className="h-5 w-40 rounded bg-slate-200" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="grid grid-cols-12 gap-2">
            <div className="col-span-4 h-4 rounded bg-slate-200" />
            <div className="col-span-4 h-4 rounded bg-slate-200" />
            <div className="col-span-2 h-4 rounded bg-slate-200" />
            <div className="col-span-2 h-4 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function DoctorHomeLoading() {
  const user = await getCurrentUser();
  const supabase = await createServerSupabaseClient();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const toDateStr = (d: Date) => d.toLocaleDateString("en-CA");

  const { data: pendingNotesList = [] } = await supabase
    .from("appointments")
    .select("doctor_notes(note_text)")
    .eq("doctor_id", user?.doctors?.doctor_id)
    .eq("status", "completed")
    .gte("appointment_date", toDateStr(today))
    .lt("appointment_date", toDateStr(tomorrow));

  const hasPendingNotes = (pendingNotesList || []).some(
    (apt: any) =>
      !apt.doctor_notes ||
      apt.doctor_notes.length === 0 ||
      apt.doctor_notes.some((note: any) => !note.note_text),
  );

  return (
    <div className="space-y-4">
      {hasPendingNotes && <PendingNotesSkeleton />}
      <StatsSkeleton />

      <div className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TableSkeleton />
        </div>
        <NextAppointmentSkeleton />
      </div>

      <BillsSkeleton />
    </div>
  );
}
