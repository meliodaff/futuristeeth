import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import AppointmentsClient from "@/app/patient/appointment/_components/AppointmentsClient";
import AppointmentsSkeleton from "@/app/patient/appointment/_components/AppointmentsSkeleton";

export default async function PatientAppointmentsPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Get patient_id from patients table
  const { data: patientData } = await supabase
    .from("patients")
    .select("patient_id")
    .eq("user_id", user.id)
    .single();

  if (!patientData) {
    redirect("/login");
  }

  const patientId = patientData.patient_id;

  return (
    <Suspense fallback={<AppointmentsSkeleton />}>
      <AppointmentsClient patientId={patientId} />
    </Suspense>
  );
}
