import Link from "next/link";
import { IoArrowBack } from "react-icons/io5";
import POSPageServer from "@/app/pos/_components/POSPageServer";

export default async function ReceptionistPOSPage() {
  return (
    <div className="space-y-4">
      <Link
        href="/receptionist/billing"
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
      >
        <IoArrowBack className="text-base" />
        <span>Back to Billing & Payments</span>
      </Link>
      <POSPageServer />
    </div>
  );
}
