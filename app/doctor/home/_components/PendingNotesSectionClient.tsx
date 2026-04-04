"use client";

import { useEffect, useState } from "react";
import PendingNotes from "./PendingNotes";

type PendingNoteRow = {
  appointment_id: string;
  patient_name: string;
  appointment_type: string;
  appointment_time: string;
};

const PENDING_NOTES_TTL_MS = 60_000;

let pendingNotesCache: { data: PendingNoteRow[]; fetchedAt: number } | null =
  null;
let pendingNotesRequestInFlight: Promise<PendingNoteRow[]> | null = null;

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
      setLoading(true);

      try {
        // Check cache first
        if (
          pendingNotesCache &&
          pendingNotesCache.fetchedAt + PENDING_NOTES_TTL_MS > Date.now()
        ) {
          setData(pendingNotesCache.data);
          setLoading(false);
          return;
        }

        // Dedup in-flight requests
        if (!pendingNotesRequestInFlight) {
          pendingNotesRequestInFlight = fetch(
            "/api/appointments/pending-notes",
            {
              method: "GET",
              cache: "no-store",
            },
          ).then(async (res) => {
            if (!res.ok) throw new Error("Failed to fetch pending notes");
            return res.json();
          });
        }

        const notes = await pendingNotesRequestInFlight;
        pendingNotesCache = { data: notes, fetchedAt: Date.now() };
        pendingNotesRequestInFlight = null;

        setData(notes);
      } catch (err) {
        console.error("Failed to load pending notes:", err);
        setData([]);
      } finally {
        setLoading(false);
      }
    };

    loadPendingNotes();
  }, []);

  return <PendingNotes appointments={data} />;
}
