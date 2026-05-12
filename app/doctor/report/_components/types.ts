export type DateRange = 'week' | 'month' | 'quarter' | 'year' | { from: string; to: string };

export type ReportTab =
  | 'financial'
  | 'scheduling'
  | 'patients'
  | 'administrative';

// ── Financial ──────────────────────────────────────────────────────────────────
export type DepositRecord = {
  date: string;
  expected: number;
  collected: number;
  discrepancy: number;
};

export type CollectionRecord = {
  label: string;
  amount: number;
};

export type ARAgingRecord = {
  patient_name: string;
  patient_id: string;
  patient_display_id: string;
  balance: number;
  bucket: '0-30' | '31-60' | '61-90' | '90+';
};

export type ProductionVsCollection = {
  label: string;
  production: number;
  collection: number;
  writeOff: number;
};

export type ExpenseRecord = {
  category: string;
  amount: number;
};

// ── Scheduling ─────────────────────────────────────────────────────────────────
export type AppointmentStatusSummary = {
  scheduled: number;
  completed: number;
  cancelled: number;
  noShow: number;
  total: number;
};

export type NoShowPatient = {
  patient_id: string;
  patient_display_id: string;
  patient_name: string;
  noShowCount: number;
  lastMissed: string;
};

export type UnscheduledTreatment = {
  patient_id: string;
  patient_display_id: string;
  patient_name: string;
  treatment: string;
  recommendedDate: string;
};

export type RecallPatient = {
  patient_display_id: string;
  patient_id: string;
  patient_name: string;
  lastVisit: string;
  daysOverdue: number;
};

// ── Patients ───────────────────────────────────────────────────────────────────
export type NewPatientRecord = {
  label: string;
  count: number;
};

export type DemographicData = {
  ageGroups: { label: string; count: number }[];
  gender: { male: number; female: number; other: number };
};

// ── Administrative ─────────────────────────────────────────────────────────────
export type ProcedureProduction = {
  type: string;
  count: number;
  percentage: number;
};

export type InventoryItem = {
  name: string;
  used: number;
  remaining: number;
  unit: string;
};

export type InventoryExpiryRiskItem = {
  itemName: string;
  lotNumber: string;
  expiryDate: string;
  quantityRemaining: number;
  unit: string;
  daysUntilExpiry: number;
  riskLevel: 'expired' | 'critical' | 'warning' | 'upcoming';
};

export type AuditLogEntry = {
  user: string;
  action: string;
  timestamp: string;
  detail: string;
};