import { Suspense } from 'react';
import AppointmentsClient from '@/app/doctor/appointment/_components/AppointmentsClient';
import AppointmentsSkeleton from '@/app/doctor/appointment/_components/AppointmentsSkeleton';

export default function AppointmentsPage() {
  return (
    <Suspense fallback={<AppointmentsSkeleton />}>
      <AppointmentsClient />
    </Suspense>
  );
}