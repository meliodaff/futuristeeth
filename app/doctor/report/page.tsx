import { Suspense } from 'react';
import { getCurrentUser } from '@/app/actions/auth';
import ReportsClient from './queries/ReportsClient';
import ReportsSkeleton from './queries/ReportsSkeleton';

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