export type TodayAppointmentRow = {
  appointment_id: string;
  display_id: string;
  appointment_time: string;
  type: string;
  status: string;
  patient_id: string;
  patient_name: string;
  patient_display_id: string;
  doctor_name: string;
};

export type PendingAppointmentRow = {
  appointment_id: string;
  display_id: string;
  appointment_date: string;
  appointment_time: string;
  type: string;
  status: string;
  patient_id: string;
  patient_name: string;
};

export type OutstandingBillRow = {
  bill_id: string;
  display_id: string;
  patient_id: string;
  patient_name: string;
  total_amount: number;
  amount_paid: number;
  balance: number;
  payment_status: string;
  issued_at: string;
  is_today_patient: boolean;
};

export type TodayStats = {
  totalToday: number;
  remaining: number;
  completed: number;
  pendingFollowUp: number;
};

export type PatientSearchResult = {
  patient_id: string;
  display_id: string;
  first_name: string;
  last_name: string;
};

export type ReceptionistDashboardData = {
  todayAppointments: TodayAppointmentRow[];
  pendingAppointments: PendingAppointmentRow[];
  outstandingBills: OutstandingBillRow[];
  todayStats: TodayStats;
};
