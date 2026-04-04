"use client";

import { useEffect, useState } from "react";
import OutstandingBills from "./OutstandingBills";

type OutstandingBillRow = {
  bill_id: string;
  display_id?: string;
  patient_name: string;
  appointment_type: string;
  amount_due: number;
  total_amount: number;
  amount_paid: number;
  payment_status: string;
  days_old: number;
};

const OUTSTANDING_BILLS_TTL_MS = 60_000;

let outstandingBillsCache: {
  data: OutstandingBillRow[];
  fetchedAt: number;
} | null = null;
let outstandingBillsRequestInFlight: Promise<OutstandingBillRow[]> | null =
  null;

export default function OutstandingBillsSectionClient() {
  const [data, setData] = useState<OutstandingBillRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadOutstandingBills = async () => {
      setLoading(true);

      try {
        // Check cache first
        if (
          outstandingBillsCache &&
          outstandingBillsCache.fetchedAt + OUTSTANDING_BILLS_TTL_MS >
            Date.now()
        ) {
          setData(outstandingBillsCache.data);
          setLoading(false);
          return;
        }

        // Dedup in-flight requests
        if (!outstandingBillsRequestInFlight) {
          outstandingBillsRequestInFlight = fetch(
            "/api/billing/outstanding-bills",
            {
              method: "GET",
              cache: "no-store",
            },
          ).then(async (res) => {
            if (!res.ok) throw new Error("Failed to fetch outstanding bills");
            return res.json();
          });
        }

        const bills = await outstandingBillsRequestInFlight;
        outstandingBillsCache = { data: bills, fetchedAt: Date.now() };
        outstandingBillsRequestInFlight = null;

        setData(bills);
      } catch (err) {
        console.error("Failed to load outstanding bills:", err);
        setData([]);
      } finally {
        setLoading(false);
      }
    };

    loadOutstandingBills();
  }, []);

  return <OutstandingBills bills={data} loading={loading} />;
}
