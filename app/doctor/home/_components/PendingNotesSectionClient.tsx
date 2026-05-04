"use client";

import { useEffect, useState } from "react";
import PendingNotes from "./PendingNotes";

type PendingNoteRow = {
  appointment_id: string;
  appointment_date: string;
  patient_name: string;
  patient_display_id?: string | null;
  appointment_display_id?: string | null;
  appointment_type: string;
  appointment_time: string;
};

const PENDING_NOTES_TTL_MS = 60_000;

let pendingNotesCache = new Map<string, { data: PendingNoteRow[]; fetchedAt: number }>();
let pendingNotesRequestInFlight = new Map<string, Promise<PendingNoteRow[]>>();

type Props = {
  clinicToday: string;
  canViewAllDoctors: boolean;
  doctorId: string;
};

export default function PendingNotesSectionClient({
  clinicToday,
  canViewAllDoctors,
  doctorId,
}: Props) {
  const [data, setData] = useState<PendingNoteRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPendingNotes = async () => {
      const cacheKey = [
        clinicToday,
        canViewAllDoctors ? "all" : "restricted",
        doctorId || "none",
      ].join("|");

      const cachedEntry = pendingNotesCache.get(cacheKey);
      const hasFreshCache =
        !!cachedEntry &&
        cachedEntry.fetchedAt + PENDING_NOTES_TTL_MS > Date.now();
      const hasLoadedData = data.length > 0;
      const shouldShowLoading = !hasLoadedData;

      if (shouldShowLoading) {
        setLoading(true);
      }

      try {
        if (hasFreshCache && cachedEntry) {
          setData(cachedEntry.data);
          setLoading(false);
          return;
        }

        if (!pendingNotesRequestInFlight.has(cacheKey)) {
          const request = fetch(
            "/api/appointments/pending-notes",
            {
              method: "GET",
              cache: "no-store",
            },
          ).then(async (res): Promise<PendingNoteRow[]> => {
            if (!res.ok) throw new Error("Failed to fetch pending notes");
            return res.json();
          });

          pendingNotesRequestInFlight.set(cacheKey, request);
          request.finally(() => {
            pendingNotesRequestInFlight.delete(cacheKey);
          });
        }

        const notes = await pendingNotesRequestInFlight.get(cacheKey)!;
        pendingNotesCache.set(cacheKey, { data: notes, fetchedAt: Date.now() });

        setData(notes);
      } catch (err) {
        console.error("Failed to load pending notes:", err);
        if (shouldShowLoading) {
          setData([]);
        }
      } finally {
        if (shouldShowLoading) {
          setLoading(false);
        }
      }
    };

    void loadPendingNotes();
  }, [clinicToday, canViewAllDoctors, doctorId]);

  return <PendingNotes appointments={data} loading={loading} />;
}
