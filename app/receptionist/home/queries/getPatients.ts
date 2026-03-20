import { SupabaseClient } from "@supabase/supabase-js";
import { Patient } from "../_components/types";

export async function getPatients(supabase: SupabaseClient) {
  try {
    const { data, error } = await supabase
      .from("patients")
      .select(
        "patient_id, display_id, first_name, last_name, email, phone, date_of_birth, gender, address",
      )
      .order("created_at", { ascending: false });

    if (error) throw error;

    return (data as Patient[]) || [];
  } catch (error) {
    console.error("Error fetching patients:", error);
    return [];
  }
}

export async function searchPatients(
  supabase: SupabaseClient,
  searchTerm: string,
) {
  try {
    const { data, error } = await supabase
      .from("patients")
      .select(
        "patient_id, display_id, first_name, last_name, email, phone, date_of_birth, gender, address",
      )
      .or(
        `first_name.ilike.%${searchTerm}%,last_name.ilike.%${searchTerm}%,display_id.ilike.%${searchTerm}%`,
      )
      .order("created_at", { ascending: false });

    if (error) throw error;

    return (data as Patient[]) || [];
  } catch (error) {
    console.error("Error searching patients:", error);
    return [];
  }
}
