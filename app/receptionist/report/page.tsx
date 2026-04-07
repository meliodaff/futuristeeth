import { Suspense } from 'react';
import ReportsClient from './queries/ReportsClient';
import ReportsSkeleton from './queries/ReportsSkeleton';

export default function ReceptionistReportPage() {
  return (
    <Suspense fallback={<ReportsSkeleton />}>
      <ReportsClient />
    </Suspense>
  );
}
