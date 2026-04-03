import AppointmentsClient from "@/app/doctor/appointment/_components/AppointmentsClient";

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
    <AppointmentsClient
      initialAppointmentId={params.appointmentId}
      initialOpenTreatment={params.openTreatment === "1"}
    />
  );
}
