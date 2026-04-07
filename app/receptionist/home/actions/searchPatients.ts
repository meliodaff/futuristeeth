"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { searchPatients } from "../queries/getPatients";
import { PatientSearchResult } from "../_components/types";

export async function searchPatientsAction(
  term: string,
): Promise<{ success: true; data: PatientSearchResult[] } | { success: false; error: string }> {
  if (term.length < 2) {
    return { success: false, error: "Search term must be at least 2 characters" };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const raw = await searchPatients(supabase, term);

    const results: PatientSearchResult[] = raw.slice(0, 8).map((p) => ({
      patient_id: p.patient_id,
      display_id: p.display_id,
      first_name: p.first_name,
      last_name: p.last_name,
    }));

    return { success: true, data: results };
  } catch {
    return { success: false, error: "Search failed" };
  }
}
