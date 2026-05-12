# Futuristeeth — Database Schema

**Version: 2.0** — PostgreSQL (Current as of March 18, 2026)

## Core Tables

### Identity & Access

- **users** — All system users (doctors, receptionists, patients)
  - PK: `user_id` (uuid)
  - Display ID: `USR-001`, `USR-002`, etc.
  - Fields: email, password_hash, role, is_active, last_login_at
- **doctors** — Doctor profiles with license, specialization, schedule
  - PK: `doctor_id` (uuid)
  - Display ID: `DOC-001`, `DOC-002`, etc.
  - FK: user_id → users
  - Fields: first_name, last_name, license_number, specialization, phone, profile_photo_url, schedule_start/end, slot_duration, breaks, available_days, digital_sig_url

- **receptionists** — Receptionist profiles
  - PK: `receptionist_id` (uuid)
  - Display ID: `REC-001`, `REC-002`, etc.
  - FK: user_id → users
  - Fields: first_name, last_name, phone, hire_date

- **patients** — Patient demographics and emergency contact info
  - PK: `patient_id` (uuid)
  - Display ID: `PAT-001`, `PAT-002`, etc.
  - FK: user_id → users, registered_by → users.user_id, assigned_doctor_id
  - Fields: first\*name, last_name, date_of_birth, gender, occupation, religion, phone, email, address, city, province, zip_code, emergency_contact_phone, emergency_contact_rel, profile_photo_url, facebook_link

- **password_reset_tokens** — Password reset token management
  - PK: `id` (uuid)
  - Fields: email (text), token (text), expires_at (timestamptz), used (bool), created_at (timestamptz)

- **otp_codes** — One-time password codes for authentication
  - PK: `otp_id` (uuid)
  - Fields: email (varchar), code (varchar), created_at (timestamptz), expires_at (timestamptz), is_used (bool), attempt_count (int4)

### Clinical Records

- **medical_history** — Patient allergies, medications, conditions, smoking/alcohol status
  - PK: `history_id` (uuid)
  - Display ID: `MED-001`, `MED-002`, etc.
  - FK: `patient_id` (UNIQUE → patients, ON DELETE CASCADE), `updated_by` (→ doctors, ON DELETE SET NULL)
  - Constraint: UNIQUE(`patient_id`) — one record per patient
  - Fields:
    - `blood_type` (enum `blood_type`, default `unknown`) — A+, A-, B+, B-, AB+, AB-, O+, O-, unknown
    - `allergies` (text[]) — array of allergy entries
    - `allergy_notes` (text) — free-text allergy details
    - `current_medications` (text) — current medications narrative
    - `past_illnesses` (text) — history of past illnesses
    - `previous_surgeries` (text) — history of previous surgeries
    - `smoking_status` (enum `smoking_status`, default `non_smoker`) — non_smoker, former_smoker, occasional, regular, heavy
    - `alcohol_use` (enum `alcohol_use`, default `none`) — none, occasional, moderate, heavy
    - `is_pregnant` (boolean, default false)
    - `has_diabetes` (boolean, default false)
    - `has_hypertension` (boolean, default false)
    - `has_heart_disease` (boolean, default false)
    - `has_bleeding_disorder` (boolean, default false)
    - `other_conditions` (text) — any other conditions not covered by boolean flags
    - `general_notes` (text) — general clinical notes
    - `updated_at` (timestamptz, default now())

- **appointments** — Scheduled appointments with status tracking
  - PK: `appointment_id` (uuid)
  - Display ID: `APT-001`, `APT-002`, etc.
  - FK: patient_id, doctor_id, booked_by (receptionist), cancelled_by (user)
  - Fields: appointment_date, appointment_time, duration_minutes, type, status, reason, receptionist_notes, cancellation_reason, cancelled_at, confirmed_at, completed_at, rescheduled_by, rescheduled_at, reschedule_reason
  - Constraint: UNIQUE(doctor_id, appointment_date, appointment_time) — no double-booking

- **doctor_notes** — Clinical notes linked to appointments
  - PK: `note_id` (uuid)
  - Display ID: `NOTE-001`, `NOTE-002`, etc.
  - FK: patient_id, doctor_id, appointment_id (optional)
  - Fields: note_text, is_private

- **oral_charts** — Patient's tooth numbering system container
  - PK: `chart_id` (uuid)
  - Display ID: `OC-001`, `OC-002`, etc.
  - FK: patient_id (UNIQUE)
  - Fields: numbering_sys, notes, exam_date, periodontal_status, occlusion_classification, overjet_mm, overbite_mm, midline_deviation_mm, has_crossbite, appliance_orthodontic, appliance_stayplate, appliance_other, tmd_clenching, tmd_clicking, tmd_trismus, tmd_muscle_spasm, intraoral_notes

- **oral_chart_findings** — Clinical findings on oral chart
  - PK: `finding_id` (uuid)
  - Display ID: `OCF-001`, `OCF-002`, etc.
  - FK: chart_id
  - Fields: tooth_code, surface, code, note

- **oral_chart_history** — Audit trail for oral chart changes
  - PK: `history_id` (uuid)
  - Display ID: `OCH-001`, `OCH-002`, etc.
  - FK: chart_id, patient_id, changed_by (auth.users)
  - Fields: entity_type (chart|tooth), change_type (update|upsert), tooth_code, previous_data (jsonb), next_data (jsonb), changed_at

- **tooth_records** — Individual tooth records
  - PK: `tooth_record_id` (uuid)
  - Display ID: `TR-001`, `TR-002`, etc.
  - FK: chart_id, patient_id, last_updated_by (doctor)
  - Fields: tooth_code, is_primary, notes, chart_code, chart_code_note
  - Constraint: UNIQUE(chart_id, tooth_code)

- **tooth_surface_conditions** — Per-surface condition & filling material
  - PK: `surface_id` (uuid)
  - Display ID: `TSC-001`, `TSC-002`, etc.
  - FK: tooth_record_id, noted_on (appointment), noted_by (doctor)
  - Fields: surface, condition, filling_material
  - Constraint: UNIQUE(tooth_record_id, surface)

- **perio_records** — Periodontal measurements (pocket depth, bleeding, recession)
  - PK: `perio_id` (uuid)
  - Display ID: `PERIO-001`, `PERIO-002`, etc.
  - FK: tooth_record_id, appointment_id, recorded_by (doctor)
  - Fields: pocket_depth_mm (numeric[]), bleeding_points (boolean[]), recession_mm (numeric[]), furcation_grade (0-3), recorded_at, updated_at
  - Notes: one record stores a periodontal reading set per tooth record and supports optional appointment linkage

- **tooth_xrays** — X-ray images and metadata
  - PK: `xray_id` (uuid)
  - Display ID: `XR-001`, `XR-002`, etc.
  - FK: patient_id, appointment_id, tooth_record_id, taken_by (doctor)
  - Fields: image_url, type, notes, taken_at

### Treatment & Prescriptions

- **treatments** — Procedures performed during appointments
  - PK: `treatment_id` (uuid)
  - Display ID: `TREAT-001`, `TREAT-002`, etc.
  - FK: appointment_id, patient_id, doctor_id
  - Fields: treatment_name, filling_material (for composite_filling), description, tooth_codes[], surfaces[], cost, duration_minutes, notes, performed_at

- **treatment_tooth_links** — Bridge table linking treatments to specific tooth records/surfaces
  - PK: `link_id` (uuid)
  - FK: treatment_id → treatments, tooth_record_id → tooth_records
  - Fields: surface (nullable for whole-tooth links), filling_material (nullable), filling_quantity (nullable), created_at
  - Constraint: UNIQUE(treatment_id, tooth_record_id, surface)
  - RLS: authenticated users with `doctor` role only (SELECT/INSERT/UPDATE/DELETE)

- **prescriptions** — Medications prescribed with status tracking
  - PK: `prescription_id` (uuid)
  - Display ID: `RX-001`, `RX-002`, etc.
  - FK: appointment_id (optional), patient_id, doctor_id
  - Fields: medication_name, generic_name, dosage, frequency, duration, quantity, instructions, status, prescribed_at, completed_at, cancelled_at

### Files & Operations

- **patient_files** — Attached documents/exports
  - PK: `file_id` (uuid)
  - Display ID: `PF-001`, `PF-002`, etc.
  - FK: patient_id, appointment_id (optional), treatment_id (optional), uploaded_by (user)
  - Fields: file_name, file_url, file_type, file_size_kb, description, uploaded_at
  - Notes: Option A linking supported via nullable `treatment_id` (one file belongs to at most one treatment)

- **notifications** — In-app notification queue
  - PK: `notification_id` (uuid)
  - Display ID: `NOTIF-001`, `NOTIF-002`, etc.
  - FK: user_id
  - Fields: type, title, message, related_id, related_type, is_read, read_at

- **appointment_reminders** — Scheduled reminders with send status
  - PK: `reminder_id` (uuid)
  - Display ID: `REMINDER-001`, `REMINDER-002`, etc.
  - FK: appointment_id, patient_id
  - Fields: remind_at, channel, message, is_sent, sent_at

- **audit_logs** — System audit trail
  - PK: `log_id` (uuid)
  - Display ID: `AUDIT-001`, `AUDIT-002`, etc.
  - FK: user_id (optional)
  - Fields: action, table_name, record_id, old_values (jsonb), new_values (jsonb), ip_address, user_agent, performed_at

### Billing & Payments

- **bills** — Invoice for appointment and/or POS sale
  - PK: `bill_id` (uuid)
  - Display ID: `BILL-001`, `BILL-002`, etc.
  - FK: patient_id (optional), appointment_id (optional), issued_by -> users.user_id
  - Fields: subtotal, discount, tax, discount_reason, total_amount, amount_paid, balance, payment_status, due_date, notes, issued_at, customer_type (registered|walkin), walkin_name, walkin_phone
  - Notes: `patient_id` and `appointment_id` are nullable to support walk-in retail invoices; POS checkout creates a new bill per transaction

- **bill_items** — Line items in bills (treatment-linked)
  - PK: `item_id` (uuid)
  - Display ID: `ITEM-001`, `ITEM-002`, etc.
  - FK: bill_id, treatment_id (optional)
  - Fields: description, quantity, unit_price, total_price

- **payments** — Payment receipts
  - PK: `payment_id` (uuid)
  - Display ID: `PAY-001`, `PAY-002`, etc.
  - FK: bill_id, patient_id, received_by (receptionist)
  - Fields: amount, payment_method, reference_no, paid_at, notes

### Inventory Management

- **inventory_categories** — Inventory item categories
  - PK: `category_id` (uuid)
  - Display ID: `CAT-001`, `CAT-002`, etc.
  - Fields: category_name, description, icon, color, is_active

- **inventory_items** — Individual inventory items (supplies, materials, equipment)
  - PK: `item_id` (uuid)
  - Display ID: `INVITEM-001`, `INVITEM-002`, etc.
  - FK: category_id → inventory_categories, preferred_supplier_id → inventory_suppliers
  - Fields: item_name, sku, description, unit_of_measure, reorder_level (default 10), reorder_quantity (default 50), unit_cost, is_active, notes, created_by, created_by_role, approval_status, approved_by, approved_at, approval_notes, submitted_at
  - Constraint: UNIQUE(sku)
  - Notes: receptionist-created items are submitted as `pending` and require doctor confirmation before becoming active

- **inventory_locations** — Storage locations within clinic
  - PK: `location_id` (uuid)
  - Display ID: `LOC-001`, `LOC-002`, etc.
  - Fields: location_name, location_type, description, is_active

- **inventory_stock** — Current stock levels by location
  - PK: `stock_id` (uuid)
  - FK: item_id → inventory_items, location_id → inventory_locations, last_updated_by → auth.users
  - Fields: quantity_on_hand (default 0), quantity_reserved (default 0), quantity_available (GENERATED: quantity_on_hand - quantity_reserved), last_counted_at, updated_at
  - Constraint: UNIQUE(item_id, location_id) — one stock record per item per location

- **inventory_suppliers** — Vendor/supplier information
  - PK: `supplier_id` (uuid)
  - Display ID: `SUPP-001`, `SUPP-002`, etc.
  - Fields: supplier_name, contact_person, email, phone, address, city, state_province, postal_code, country, payment_terms, tax_id, is_active, notes, created_by, created_by_role, approval_status, approved_by, approved_at, approval_notes, submitted_at
  - Notes: receptionist-created suppliers are submitted as `pending` and require doctor confirmation before becoming active

- **inventory_transactions** — Audit trail for stock movements
  - PK: `transaction_id` (uuid)
  - Display ID: `INVTX-001`, `INVTX-002`, etc.
  - FK: item_id → inventory_items, location_id → inventory_locations, created_by → auth.users
  - Fields: transaction_type (purchase|usage|adjustment|transfer|count), quantity_change, quantity_before, quantity_after, reference_type (purchase_order|appointment|manual_adjustment|pos_sale), reference_id, expiry_date, lot_number, source_batch_id, customer_type (registered|walkin), patient_id, walkin_name, walkin_phone, notes, created_at

- **inventory_stock_batches** — Batch-level stock tracking for FEFO and expiry accuracy
  - PK: `batch_id` (uuid)
  - FK: item_id → inventory_items, location_id → inventory_locations, created_by → auth.users
  - Fields: lot_number, expiry_date, quantity_received, quantity_remaining, unit_cost, notes, created_at, updated_at
  - Notes: `lot_number` is the manufacturer/supplier batch code printed on packaging; one item can have multiple batches with different expiry dates

- **inventory_transaction_batch_allocations** — Links a usage transaction to consumed batches
  - PK: `allocation_id` (uuid)
  - FK: transaction_id → inventory_transactions, batch_id → inventory_stock_batches
  - Fields: quantity_allocated, created_at
  - Constraint: `quantity_allocated > 0`

- **inventory_purchase_orders** — Purchase orders from suppliers
  - PK: `order_id` (uuid)
  - Display ID: `PO-001`, `PO-002`, etc.
  - FK: supplier_id → inventory_suppliers, created_by → auth.users
  - Fields: order_date, expected_delivery_date, actual_delivery_date, status (pending|ordered|partially_received|received|cancelled), total_amount, notes, created_by_role, approval_status, approved_by, approved_at, approval_notes, submitted_at, created_at, updated_at
  - Notes: receptionist-created purchase orders are submitted as `pending` and require doctor confirmation before operational actions (edit/receive/status changes)

- **inventory_purchase_order_items** — Line items for purchase orders
  - PK: `order_item_id` (uuid)
  - FK: order_id → inventory_purchase_orders, item_id → inventory_items
  - Fields: quantity_ordered, quantity_received (default 0), unit_price, line_total (GENERATED: quantity_ordered \* unit_price), notes

- **inventory_restock_requests** — Restock requests for item/location stock
  - PK: `request_id` (uuid)
  - Display ID: `REQ-001`, `REQ-002`, etc.
  - FK: stock_id → inventory_stock, item_id → inventory_items, location_id → inventory_locations, requested_by → auth.users, approved_by → auth.users
  - Fields: quantity_requested, lot_number, expiry_date, notes, status (pending), approval_notes, approved_at, created_at, updated_at
  - Constraint: `quantity_requested > 0`

## User-Defined Types (Enums)

**User & Access:**

- `user_role` — doctor, receptionist, patient
- `gender_type` — male, female, other, prefer_not_to_say

**Appointments:**

- `appointment_status` — pending, confirmed, in_progress, completed, cancelled, no_show, re_scheduled
- `appointment_type` — checkup, dental_cleaning, dental_filling, tooth_extraction, root_canal_therapy, esthetic_cosmetic_dentistry, crown_fixed_bridges, orthodontics_braces, dentures, whitening, implant, veneer, walk_in, other
  **Clinical:**

- `surface_condition` — healthy, caries, filling, fracture, sealant, missing
- `filling_material` — composite, amalgam, gold, ceramic, glass_ionomer, none
- `tooth_surface` — mesial, distal, buccal, lingual, occlusal, incisal
- `xray_type` — periapical, bitewing, panoramic, cephalometric, cbct
- `numbering_system` — fdi, universal, palmer
- `oral_chart_code` — SOUND, CO, C, F, M, RCT, PERIO, EXO, SUPRA, RF, P, CD, PD, WSL, CL, ECC, GI1, GI2, GI3, ANUG, MOB1, MOB2, MOB3, AB, AT, AF, ER, DI, MDI, AM, PFS, GI, TF, JC, PFM, PC, ZIRC, MC, RT, MIC, MAC, ANO, HYP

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

**Inventory:**

- `inventory_item_approval_status` — pending, approved, rejected
- `inventory_supplier_approval_status` — pending, approved, rejected
- `inventory_purchase_order_approval_status` — pending, approved, rejected

## Key Constraints

- **No double-booking:** UNIQUE(doctor_id, appointment_date, appointment_time) on appointments
- **One chart per patient:** UNIQUE(patient_id) on oral_charts
- **One medical history per patient:** UNIQUE(patient_id) on medical_history
- **One surface per tooth:** UNIQUE(tooth_record_id, surface) on tooth_surface_conditions
- **User relationships:** UNIQUE(user_id) on doctors and receptionists

## Triggers

| Trigger                     | Tables                               | Action              | Notes                                |
| --------------------------- | ------------------------------------ | ------------------- | ------------------------------------ |
| `trg_*_updated_at`          | Most tables with `updated_at` column | BEFORE UPDATE       | Sets `updated_at = NOW()`            |
| `trg_payments_recalc_bill`  | payments                             | AFTER INSERT/UPDATE | Recalculates bill status and balance |
| `trg_tooth_record_chart_ts` | tooth_records                        | AFTER INSERT/UPDATE | Updates oral_chart's `updated_at`    |

## Total Table Count

**36 tables:**

**Identity & Access (6):**

1. users
2. doctors
3. receptionists
4. patients
5. password_reset_tokens
6. otp_codes

**Dentistry Records (5):** 11. tooth_records 12. tooth_surface_conditions 13. perio_records 14. tooth_xrays 15. treatments

**Operations (5):** 16. prescriptions 17. patient_files 18. notifications 19. appointment_reminders 20. audit_logs

**Billing & Payments (3):** 21. bills 22. bill_items 23. payments

**Inventory Management (11):** 24. inventory_categories 25. inventory_items 26. inventory_locations 27. inventory_stock 28. inventory_suppliers 29. inventory_transactions 30. inventory_stock_batches 31. inventory_transaction_batch_allocations 32. inventory_purchase_orders 33. inventory_purchase_order_items 34. inventory_restock_requests

## Primary Key Naming Convention

Each table uses a descriptive PK name:

- `user_id`, `doctor_id`, `patient_id`, `appointment_id`, etc.
- NOT generic `id` column

(Important for migrations and queries)

## Display ID Column (v2.0+)

**All 24 tables** now include a `display_id` column for human-readable display in UI and reports.

**Column Details:**

- Column name: `display_id` (TEXT, UNIQUE)
- Format: `[PREFIX]-NNN` (e.g., `DOC-001`, `PAT-042`, `APT-007`)
- **Display purposes ONLY** — NOT used for database identification
- Generated via PostgreSQL sequences (auto-incrementing, no gaps)
- Ordered by creation timestamp to match insertion order

**Display ID Prefixes by Table:**

| #   | Table               | Prefix | #   | Table                 | Prefix   |
| --- | ------------------- | ------ | --- | --------------------- | -------- |
| 1   | users               | USR    | 13  | tooth_xrays           | XR       |
| 2   | doctors             | DOC    | 14  | treatments            | TREAT    |
| 3   | receptionists       | REC    | 15  | prescriptions         | RX       |
| 4   | patients            | PAT    | 16  | patient_files         | PF       |
| 5   | medical_history     | MED    | 17  | notifications         | NOTIF    |
| 6   | appointments        | APT    | 18  | appointment_reminders | REMINDER |
| 7   | doctor_notes        | NOTE   | 19  | audit_logs            | AUDIT    |
| 8   | oral_charts         | OC     | 20  | bills                 | BILL     |
| 9   | oral_chart_findings | OCF    | 21  | bill_items            | ITEM     |
| 10  | tooth_records       | TR     | 22  | payments              | PAY      |
| 11  | tooth_surface_cond. | TSC    | 23  | oral_chart_history    | OCH      |
| 12  | perio_records       | PERIO  | 24  | inventory_restock_requests | REQ |

---

**Last Updated:** May 2, 2026
**Changes from v1.2:** Added `oral_chart_findings` and `oral_chart_history` tables for enhanced clinical tracking
**Changes from v2.0:** Added `display_id` column to all tables with sequential auto-increment via sequences
**Changes from v2.1:** Added 8 inventory management tables (categories, items, locations, stock, suppliers, transactions, purchase orders, purchase order items)
**Changes from v2.2:** Expanded `medical_history` documentation to reflect full column set including boolean condition flags, enum defaults, and FK constraints
**Changes from v2.3:** Added inventory item approval workflow documentation (`approval_status`, `approved_by`, `approved_at`, `approval_notes`, submitter metadata) and documented `partially_received` purchase-order status
**Changes from v2.4:** Added supplier approval workflow documentation (`approval_status`, `approved_by`, `approved_at`, `approval_notes`, submitter metadata)
**Changes from v2.5:** Added purchase-order approval workflow documentation and enum (`inventory_purchase_order_approval_status`)
**Changes from v2.6:** Added implemented `perio_records` table details (field types, furcation range note, timestamps, and usage notes)
**Changes from v2.7:** Removed legacy `tooth_records.status`, `tooth_records.tooth_name`, `tooth_records.mobility_grade`, and the `tooth_status` enum
**Changes from v2.8:** Added `inventory_restock_requests` table and display ID prefix
