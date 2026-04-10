export type StaffUserRole = "doctor" | "receptionist";

export type StaffUserTableRow = {
  user_id: string;
  user_display_id: string;
  staff_display_id: string;
  full_name: string;
  email: string;
  role: StaffUserRole;
  is_active: boolean;
  is_admin_doctor: boolean;
  created_at: string;
};

export type CreateStaffOptimisticInput = {
  firstName: string;
  lastName: string;
  email: string;
  role: StaffUserRole;
};
