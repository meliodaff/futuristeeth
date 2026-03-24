import { Suspense } from "react";
import AppointmentsClient from "@/app/doctor/appointment/_components/AppointmentsClient";
import AppointmentsSkeleton from "@/app/doctor/appointment/_components/AppointmentsSkeleton";

interface AppointmentsPageProps {
  searchParams: Promise<{
    appointmentId?: string;
    openTreatment?: string;
  }>;
}

export default async function AppointmentsPage({
  searchParams,
}: AppointmentsPageProps) {
  const params = await searchParams;

  return (
    <Suspense fallback={<AppointmentsSkeleton />}>
      <AppointmentsClient
        initialAppointmentId={params.appointmentId}
        initialOpenTreatment={params.openTreatment === "1"}
      />
    </Suspense>
  );
}
