import { getCurrentUser } from '@/app/actions/auth';
import { Suspense } from 'react';
import ReportsClient from './_components/ReportsClient';
import ReportsSkeleton from './_components/ReportsSkeleton';

async function ReportsData() {
  const user = await getCurrentUser();
  const doctorId = user?.doctors?.doctor_id ?? '';
  return <ReportsClient doctorId={doctorId} />;
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<ReportsSkeleton />}>
      <ReportsData />
    </Suspense>
  );
}