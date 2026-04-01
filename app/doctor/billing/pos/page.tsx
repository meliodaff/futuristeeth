import Link from "next/link";
import { IoArrowBack } from "react-icons/io5";
import POSPageServer from "@/app/pos/_components/POSPageServer";

interface BillingPOSPageProps {
  searchParams: Promise<{
    appointmentId?: string;
    patientId?: string;
    customerMode?: string;
  }>;
}

export default async function BillingPOSPage({
  searchParams,
}: BillingPOSPageProps) {
  const params = await searchParams;

  return (
    <div className="space-y-4">
      <Link
        href="/doctor/billing"
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
      >
        <IoArrowBack className="text-base" />
        <span>Back to Billing & Payments</span>
      </Link>

      <POSPageServer
        initialAppointmentId={params.appointmentId}
        initialPatientId={params.patientId}
        initialCustomerMode={params.customerMode}
      />
    </div>
  );
}
