export type DateRange = 'week' | 'month' | 'quarter' | 'year';

export type AppointmentSummaryData = {
  label: string;
  count: number;
  color: string;
};

export type ProcedureData = {
  type: string;
  count: number;
  percentage: number;
};

export type DemographicsData = {
  ageGroups: { label: string; count: number }[];
  gender: { male: number; female: number; other: number };
};

export type CancellationData = {
  label: string;
  noShow: number;
  cancelled: number;
};

export type PatientFrequencyData = {
  patient_name: string;
  patient_id: string;
  visit_count: number;
};

export type ReportStats = {
  totalAppointments: number;
  completed: number;
  cancelled: number;
  noShow: number;
  newPatients: number;
};