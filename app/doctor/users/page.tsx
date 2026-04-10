import { createServerSupabaseClient } from "@/lib/supabase/server";
import CreateStaffAccountCard from "../setting/_components/CreateStaffAccountCard";
import UsersTableClient, {
  StaffUserTableRow,
} from "./_components/UsersTableClient";

type StaffUserRow = {
  user_id: string;
  display_id: string | null;
  email: string;
  role: "doctor" | "receptionist" | "patient";
  is_active: boolean;
  is_admin_doctor: boolean;
  created_at: string;
};

type DoctorProfileRow = {
  user_id: string;
  doctor_id: string;
  display_id: string | null;
  first_name: string | null;
  last_name: string | null;
};

type ReceptionistProfileRow = {
  user_id: string;
  receptionist_id: string;
  display_id: string | null;
  first_name: string | null;
  last_name: string | null;
};

export default async function UsersPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let isAdminDoctor = false;

  if (authUser?.id) {
    const { data: userData } = await supabase
      .from("users")
      .select("role, is_admin_doctor")
      .eq("user_id", authUser.id)
      .maybeSingle();

    isAdminDoctor =
      userData?.role === "doctor" && userData?.is_admin_doctor === true;
  }

  const { data: usersData } = await supabase
    .from("users")
    .select(
      "user_id, display_id, email, role, is_active, is_admin_doctor, created_at",
    )
    .in("role", ["doctor", "receptionist"])
    .order("created_at", { ascending: false });

  const staffUsers = (usersData || []) as StaffUserRow[];
  const doctorUserIds = staffUsers
    .filter((user) => user.role === "doctor")
    .map((user) => user.user_id);
  const receptionistUserIds = staffUsers
    .filter((user) => user.role === "receptionist")
    .map((user) => user.user_id);

  const [{ data: doctorsData }, { data: receptionistsData }] =
    await Promise.all([
      doctorUserIds.length
        ? supabase
            .from("doctors")
            .select("user_id, doctor_id, display_id, first_name, last_name")
            .in("user_id", doctorUserIds)
        : Promise.resolve({ data: [] as DoctorProfileRow[] }),
      receptionistUserIds.length
        ? supabase
            .from("receptionists")
            .select(
              "user_id, receptionist_id, display_id, first_name, last_name",
            )
            .in("user_id", receptionistUserIds)
        : Promise.resolve({ data: [] as ReceptionistProfileRow[] }),
    ]);

  const nameByUserId = new Map<string, string>();
  const staffDisplayIdByUserId = new Map<string, string>();
  const mergeDoctorRows = (rows: DoctorProfileRow[] = []) => {
    rows.forEach((row) => {
      const fullName = [row.first_name, row.last_name]
        .filter(Boolean)
        .join(" ")
        .trim();
      nameByUserId.set(row.user_id, fullName || "- -");
      staffDisplayIdByUserId.set(
        row.user_id,
        row.display_id || `DOC-${row.doctor_id.slice(0, 8).toUpperCase()}`,
      );
    });
  };

  const mergeReceptionistRows = (rows: ReceptionistProfileRow[] = []) => {
    rows.forEach((row) => {
      const fullName = [row.first_name, row.last_name]
        .filter(Boolean)
        .join(" ")
        .trim();
      nameByUserId.set(row.user_id, fullName || "- -");
      staffDisplayIdByUserId.set(
        row.user_id,
        row.display_id ||
          `REC-${row.receptionist_id.slice(0, 8).toUpperCase()}`,
      );
    });
  };

  mergeDoctorRows((doctorsData || []) as DoctorProfileRow[]);
  mergeReceptionistRows((receptionistsData || []) as ReceptionistProfileRow[]);

  const usersForTable: StaffUserTableRow[] = staffUsers.map((staff) => ({
    user_id: staff.user_id,
    user_display_id:
      staff.display_id || `USR-${staff.user_id.slice(0, 8).toUpperCase()}`,
    staff_display_id: staffDisplayIdByUserId.get(staff.user_id) || "Pending ID",
    full_name: nameByUserId.get(staff.user_id) || "- -",
    email: staff.email,
    role: staff.role as "doctor" | "receptionist",
    is_active: staff.is_active,
    is_admin_doctor: staff.is_admin_doctor,
    created_at: staff.created_at,
  }));

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          Users
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Create and manage staff user accounts
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-6">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Staff Users
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Doctors and receptionists currently registered in the system.
            {!isAdminDoctor
              ? " Only admin doctors can create new accounts."
              : ""}
          </p>
        </div>

        <div className="p-4 sm:p-6">
          <UsersTableClient
            users={usersForTable}
            toolbarAction={isAdminDoctor ? <CreateStaffAccountCard /> : null}
          />
        </div>
      </section>
    </div>
  );
}
