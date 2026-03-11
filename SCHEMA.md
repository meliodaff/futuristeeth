# Dentacare — Database Schema

**Version: 1.2** — PostgreSQL

## Core Tables

### Identity & Access

- **users** — All system users (doctors, receptionists, patients)
- **doctors** — Doctor profiles with license, specialization, schedule
- **receptionists** — Receptionist profiles
- **patients** — Patient demographics and emergency contact info

### Clinical Records

- **medical_history** — Patient allergies, medications, conditions, smoking/alcohol status
- **appointments** — Scheduled appointments with status tracking
- **doctor_notes** — Clinical notes linked to appointments
- **oral_charts** — Patient's tooth numbering system container
- **tooth_records** — Individual tooth status and mobility
- **tooth_surface_conditions** — Per-surface condition & filling material
- **perio_records** — Periodontal measurements (pocket depth, bleeding, recession)
- **tooth_xrays** — X-ray images and metadata

### Treatment & Prescriptions

- **treatments** — Procedures performed during appointments
- **prescriptions** — Medications prescribed with status tracking

### Files & Operations

- **patient_files** — Attached documents/exports
- **notifications** — In-app notification queue
- **appointment_reminders** — Scheduled reminders with send status
- **audit_logs** — System audit trail

### Billing & Payments

- **bills** — Invoice per appointment
- **bill_items** — Line items in bills (treatment-linked)
- **payments** — Payment receipts

## Enums

**User & Access:**

- `user_role` — doctor, receptionist, patient
- `gender_type` — male, female, other, prefer_not_to_say

**Appointments:**

- `appointment_status` — scheduled, confirmed, in_progress, completed, cancelled, no_show
- `appointment_type` — checkup, cleaning, filling, extraction, crown, root_canal, orthodontics, dentures, whitening, implant, veneer, other

**Clinical:**

- `tooth_status` — healthy, decayed, filled, missing, crowned, implant, unerupted, urgent
- `surface_condition` — healthy, caries, filling, fracture, sealant, missing
- `filling_material` — composite, amalgam, gold, ceramic, glass_ionomer, none
- `tooth_surface` — mesial, distal, buccal, lingual, occlusal, incisal
- `xray_type` — periapical, bitewing, panoramic, cephalometric, cbct

**Medical:**

- `blood_type` — A+, A-, B+, B-, AB+, AB-, O+, O-, unknown
- `smoking_status` — non_smoker, former_smoker, occasional, regular, heavy
- `alcohol_use` — none, occasional, moderate, heavy

**Billing:**

- `payment_method` — cash, credit_card, debit_card, gcash, maya, insurance, bank_transfer
- `payment_status` — paid, partial, unpaid, waived, refunded

**Operations:**

- `notification_type` — appointment_reminder, appointment_confirmed, appointment_cancelled, new_patient, prescription_due, billing_alert, report_ready, general
- `prescription_status` — active, completed, cancelled
- `numbering_system` — fdi, universal, palmer

## Key Constraints

- **No double-booking:** unique (doctor_id, appointment_date, appointment_time) on appointments
- **One chart per patient:** unique patient_id on oral_charts
- **One tooth per chart:** unique (chart_id, tooth_code) on tooth_records
- **One surface per tooth:** unique (tooth_record_id, surface) on tooth_surface_conditions

## Triggers

| Trigger                     | Table                                                                                                              | Action                     | Notes                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------- | ----------------------------------------------------------- |
| `trg_*_updated_at`          | users, doctors, receptionists, patients, appointments, oral_charts, tooth_records, tooth_surface_conditions, bills | BEFORE UPDATE              | Sets `updated_at = NOW()`                                   |
| `trg_payments_recalc_bill`  | payments                                                                                                           | AFTER INSERT/UPDATE/DELETE | Recalculates bill `amount_paid` and `payment_status`        |
| `trg_tooth_record_chart_ts` | tooth_records                                                                                                      | AFTER INSERT/UPDATE        | Updates oral_chart's `updated_at` when tooth record changes |

## Views

- **v_todays_appointments** — Today's schedule with patient/doctor details
- **v_patient_summary** — Full patient profile with last visit, next appointment, outstanding balance
- **v_outstanding_bills** — Unpaid/partial bills sorted by balance
- **v_doctor_daily_stats** — Appointment counts by status for each doctor today
- **v_patient_oral_chart** — Full tooth chart with surface conditions per patient

## Indexes

Search performance optimized for:

- Patient lookup (name, phone, email)
- Appointment filtering (doctor, date, status)
- Bill status & balance tracking
- Audit trail (user, table, timestamp)
- Notifications (user, read status)

## Seed Data

Pre-populated with:

- 1 doctor (Dr. Miguel Reyes)
- 1 receptionist (Gina Cruz)
- 3 patients (Maria Santos, Jose Reyes, Ana Cruz)
- Sample medical histories, appointments, oral charts, treatments, prescriptions, bills, and notifications

---

**For full SQL schema, see the database initialization script.**
