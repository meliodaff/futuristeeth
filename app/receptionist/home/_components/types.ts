export type Appointment = {
  appointment_id: string;
  patient_id: string;
  display_id: string;
  appointment_date: string;
  appointment_time: string;
  type: string;
  status: string;
  doctor_id: string;
  patients?: {
    first_name: string;
    last_name: string;
    date_of_birth?: string;
    display_id: string;
  } | null;
};

export type Patient = {
  patient_id: string;
  display_id: string;
  first_name: string;
  last_name: string;
  email?: string | null;
  phone?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  address?: string | null;
};

export type BillingRecord = {
  invoice_id: string;
  display_id: string;
  patient_id: string;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  status: string;
  invoice_date: string;
  due_date: string | null;
  patients?: {
    first_name: string;
    last_name: string;
    display_id: string;
  } | null;
};

export type StatsData = {
  totalAppointments: number;
  totalPatients: number;
  outstandingBills: number;
  pendingAppointments: number;
  thisMonthTotal: number;
  thisMonthConfirmed: number;
  thisMonthPending: number;
  thisMonthCompleted: number;
  thisMonthCancelled: number;
};