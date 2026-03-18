-- Migration: Add custom formatted display ID columns to all tables using sequences
-- Date: 2026-03-18
-- Purpose: Add human-readable formatted IDs for display purposes only
-- These are NOT primary keys and do NOT affect table identification
-- Uses simple sequences per table (no gap-filling)

-- ============================================================================
-- 1. USERS TABLE (USR prefix)
-- ============================================================================

CREATE SEQUENCE users_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE users ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

-- Populate existing rows
DO $$
DECLARE
  v_counter INT := 1;
  v_user_id UUID;
BEGIN
  FOR v_user_id IN
    SELECT user_id FROM users WHERE display_id IS NULL ORDER BY created_at ASC
  LOOP
    UPDATE users SET display_id = 'USR-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE user_id = v_user_id;
    v_counter := v_counter + 1;
  END LOOP;
  -- Set sequence start to next number after highest ID
  PERFORM setval('users_display_id_seq', v_counter);
END $$;

-- Update default value to use sequence
ALTER TABLE users ALTER COLUMN display_id SET DEFAULT 'USR-' || LPAD(nextval('users_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 2. DOCTORS TABLE (DOC prefix)
-- ============================================================================

CREATE SEQUENCE doctors_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE doctors ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_doctor_id UUID;
BEGIN
  FOR v_doctor_id IN
    SELECT doctor_id FROM doctors WHERE display_id IS NULL ORDER BY created_at ASC
  LOOP
    UPDATE doctors SET display_id = 'DOC-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE doctor_id = v_doctor_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('doctors_display_id_seq', v_counter);
END $$;

ALTER TABLE doctors ALTER COLUMN display_id SET DEFAULT 'DOC-' || LPAD(nextval('doctors_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 3. RECEPTIONISTS TABLE (REC prefix)
-- ============================================================================

CREATE SEQUENCE receptionists_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE receptionists ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_receptionist_id UUID;
BEGIN
  FOR v_receptionist_id IN
    SELECT receptionist_id FROM receptionists WHERE display_id IS NULL ORDER BY created_at ASC
  LOOP
    UPDATE receptionists SET display_id = 'REC-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE receptionist_id = v_receptionist_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('receptionists_display_id_seq', v_counter);
END $$;

ALTER TABLE receptionists ALTER COLUMN display_id SET DEFAULT 'REC-' || LPAD(nextval('receptionists_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 4. PATIENTS TABLE (PAT prefix)
-- ============================================================================

CREATE SEQUENCE patients_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE patients ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_patient_id UUID;
BEGIN
  FOR v_patient_id IN
    SELECT patient_id FROM patients WHERE display_id IS NULL ORDER BY created_at ASC
  LOOP
    UPDATE patients SET display_id = 'PAT-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE patient_id = v_patient_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('patients_display_id_seq', v_counter);
END $$;

ALTER TABLE patients ALTER COLUMN display_id SET DEFAULT 'PAT-' || LPAD(nextval('patients_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 5. MEDICAL_HISTORY TABLE (MED prefix)
-- ============================================================================

CREATE SEQUENCE medical_history_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE medical_history ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_history_id UUID;
BEGIN
  FOR v_history_id IN
    SELECT history_id FROM medical_history WHERE display_id IS NULL ORDER BY updated_at ASC
  LOOP
    UPDATE medical_history SET display_id = 'MED-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE history_id = v_history_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('medical_history_display_id_seq', v_counter);
END $$;

ALTER TABLE medical_history ALTER COLUMN display_id SET DEFAULT 'MED-' || LPAD(nextval('medical_history_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 6. APPOINTMENTS TABLE (APT prefix)
-- ============================================================================

CREATE SEQUENCE appointments_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE appointments ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_appointment_id UUID;
BEGIN
  FOR v_appointment_id IN
    SELECT appointment_id FROM appointments WHERE display_id IS NULL ORDER BY created_at ASC
  LOOP
    UPDATE appointments SET display_id = 'APT-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE appointment_id = v_appointment_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('appointments_display_id_seq', v_counter);
END $$;

ALTER TABLE appointments ALTER COLUMN display_id SET DEFAULT 'APT-' || LPAD(nextval('appointments_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 7. DOCTOR_NOTES TABLE (NOTE prefix)
-- ============================================================================

CREATE SEQUENCE doctor_notes_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE doctor_notes ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_note_id UUID;
BEGIN
  FOR v_note_id IN
    SELECT note_id FROM doctor_notes WHERE display_id IS NULL ORDER BY created_at ASC
  LOOP
    UPDATE doctor_notes SET display_id = 'NOTE-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE note_id = v_note_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('doctor_notes_display_id_seq', v_counter);
END $$;

ALTER TABLE doctor_notes ALTER COLUMN display_id SET DEFAULT 'NOTE-' || LPAD(nextval('doctor_notes_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 8. ORAL_CHARTS TABLE (OC prefix)
-- ============================================================================

CREATE SEQUENCE oral_charts_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE oral_charts ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_chart_id UUID;
BEGIN
  FOR v_chart_id IN
    SELECT chart_id FROM oral_charts WHERE display_id IS NULL ORDER BY created_at ASC
  LOOP
    UPDATE oral_charts SET display_id = 'OC-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE chart_id = v_chart_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('oral_charts_display_id_seq', v_counter);
END $$;

ALTER TABLE oral_charts ALTER COLUMN display_id SET DEFAULT 'OC-' || LPAD(nextval('oral_charts_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 9. ORAL_CHART_FINDINGS TABLE (OCF prefix)
-- ============================================================================

CREATE SEQUENCE oral_chart_findings_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE oral_chart_findings ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_finding_id UUID;
BEGIN
  FOR v_finding_id IN
    SELECT finding_id FROM oral_chart_findings WHERE display_id IS NULL ORDER BY created_at ASC
  LOOP
    UPDATE oral_chart_findings SET display_id = 'OCF-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE finding_id = v_finding_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('oral_chart_findings_display_id_seq', v_counter);
END $$;

ALTER TABLE oral_chart_findings ALTER COLUMN display_id SET DEFAULT 'OCF-' || LPAD(nextval('oral_chart_findings_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 10. TOOTH_RECORDS TABLE (TR prefix)
-- ============================================================================

CREATE SEQUENCE tooth_records_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE tooth_records ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_tooth_record_id UUID;
BEGIN
  FOR v_tooth_record_id IN
    SELECT tooth_record_id FROM tooth_records WHERE display_id IS NULL ORDER BY updated_at ASC
  LOOP
    UPDATE tooth_records SET display_id = 'TR-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE tooth_record_id = v_tooth_record_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('tooth_records_display_id_seq', v_counter);
END $$;

ALTER TABLE tooth_records ALTER COLUMN display_id SET DEFAULT 'TR-' || LPAD(nextval('tooth_records_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 11. TOOTH_SURFACE_CONDITIONS TABLE (TSC prefix)
-- ============================================================================

CREATE SEQUENCE tooth_surface_conditions_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE tooth_surface_conditions ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_surface_id UUID;
BEGIN
  FOR v_surface_id IN
    SELECT surface_id FROM tooth_surface_conditions WHERE display_id IS NULL ORDER BY created_at ASC
  LOOP
    UPDATE tooth_surface_conditions SET display_id = 'TSC-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE surface_id = v_surface_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('tooth_surface_conditions_display_id_seq', v_counter);
END $$;

ALTER TABLE tooth_surface_conditions ALTER COLUMN display_id SET DEFAULT 'TSC-' || LPAD(nextval('tooth_surface_conditions_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 12. PERIO_RECORDS TABLE (PERIO prefix)
-- ============================================================================

CREATE SEQUENCE perio_records_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE perio_records ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_perio_id UUID;
BEGIN
  FOR v_perio_id IN
    SELECT perio_id FROM perio_records WHERE display_id IS NULL ORDER BY recorded_at ASC
  LOOP
    UPDATE perio_records SET display_id = 'PERIO-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE perio_id = v_perio_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('perio_records_display_id_seq', v_counter);
END $$;

ALTER TABLE perio_records ALTER COLUMN display_id SET DEFAULT 'PERIO-' || LPAD(nextval('perio_records_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 13. TOOTH_XRAYS TABLE (XR prefix)
-- ============================================================================

CREATE SEQUENCE tooth_xrays_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE tooth_xrays ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_xray_id UUID;
BEGIN
  FOR v_xray_id IN
    SELECT xray_id FROM tooth_xrays WHERE display_id IS NULL ORDER BY taken_at ASC
  LOOP
    UPDATE tooth_xrays SET display_id = 'XR-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE xray_id = v_xray_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('tooth_xrays_display_id_seq', v_counter);
END $$;

ALTER TABLE tooth_xrays ALTER COLUMN display_id SET DEFAULT 'XR-' || LPAD(nextval('tooth_xrays_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 14. TREATMENTS TABLE (TREAT prefix)
-- ============================================================================

CREATE SEQUENCE treatments_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE treatments ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_treatment_id UUID;
BEGIN
  FOR v_treatment_id IN
    SELECT treatment_id FROM treatments WHERE display_id IS NULL ORDER BY performed_at ASC
  LOOP
    UPDATE treatments SET display_id = 'TREAT-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE treatment_id = v_treatment_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('treatments_display_id_seq', v_counter);
END $$;

ALTER TABLE treatments ALTER COLUMN display_id SET DEFAULT 'TREAT-' || LPAD(nextval('treatments_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 15. PRESCRIPTIONS TABLE (RX prefix)
-- ============================================================================

CREATE SEQUENCE prescriptions_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_prescription_id UUID;
BEGIN
  FOR v_prescription_id IN
    SELECT prescription_id FROM prescriptions WHERE display_id IS NULL ORDER BY prescribed_at ASC
  LOOP
    UPDATE prescriptions SET display_id = 'RX-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE prescription_id = v_prescription_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('prescriptions_display_id_seq', v_counter);
END $$;

ALTER TABLE prescriptions ALTER COLUMN display_id SET DEFAULT 'RX-' || LPAD(nextval('prescriptions_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 16. PATIENT_FILES TABLE (PF prefix)
-- ============================================================================

CREATE SEQUENCE patient_files_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE patient_files ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_file_id UUID;
BEGIN
  FOR v_file_id IN
    SELECT file_id FROM patient_files WHERE display_id IS NULL ORDER BY uploaded_at ASC
  LOOP
    UPDATE patient_files SET display_id = 'PF-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE file_id = v_file_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('patient_files_display_id_seq', v_counter);
END $$;

ALTER TABLE patient_files ALTER COLUMN display_id SET DEFAULT 'PF-' || LPAD(nextval('patient_files_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 17. NOTIFICATIONS TABLE (NOTIF prefix)
-- ============================================================================

CREATE SEQUENCE notifications_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_notification_id UUID;
BEGIN
  FOR v_notification_id IN
    SELECT notification_id FROM notifications WHERE display_id IS NULL ORDER BY created_at ASC
  LOOP
    UPDATE notifications SET display_id = 'NOTIF-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE notification_id = v_notification_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('notifications_display_id_seq', v_counter);
END $$;

ALTER TABLE notifications ALTER COLUMN display_id SET DEFAULT 'NOTIF-' || LPAD(nextval('notifications_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 18. APPOINTMENT_REMINDERS TABLE (REMINDER prefix)
-- ============================================================================

CREATE SEQUENCE appointment_reminders_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE appointment_reminders ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_reminder_id UUID;
BEGIN
  FOR v_reminder_id IN
    SELECT reminder_id FROM appointment_reminders WHERE display_id IS NULL ORDER BY created_at ASC
  LOOP
    UPDATE appointment_reminders SET display_id = 'REMINDER-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE reminder_id = v_reminder_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('appointment_reminders_display_id_seq', v_counter);
END $$;

ALTER TABLE appointment_reminders ALTER COLUMN display_id SET DEFAULT 'REMINDER-' || LPAD(nextval('appointment_reminders_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 19. AUDIT_LOGS TABLE (AUDIT prefix)
-- ============================================================================

CREATE SEQUENCE audit_logs_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_log_id UUID;
BEGIN
  FOR v_log_id IN
    SELECT log_id FROM audit_logs WHERE display_id IS NULL ORDER BY performed_at ASC
  LOOP
    UPDATE audit_logs SET display_id = 'AUDIT-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE log_id = v_log_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('audit_logs_display_id_seq', v_counter);
END $$;

ALTER TABLE audit_logs ALTER COLUMN display_id SET DEFAULT 'AUDIT-' || LPAD(nextval('audit_logs_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 20. BILLS TABLE (BILL prefix)
-- ============================================================================

CREATE SEQUENCE bills_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE bills ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_bill_id UUID;
BEGIN
  FOR v_bill_id IN
    SELECT bill_id FROM bills WHERE display_id IS NULL ORDER BY issued_at ASC
  LOOP
    UPDATE bills SET display_id = 'BILL-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE bill_id = v_bill_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('bills_display_id_seq', v_counter);
END $$;

ALTER TABLE bills ALTER COLUMN display_id SET DEFAULT 'BILL-' || LPAD(nextval('bills_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 21. BILL_ITEMS TABLE (ITEM prefix)
-- ============================================================================

CREATE SEQUENCE bill_items_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE bill_items ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_item_id UUID;
BEGIN
  FOR v_item_id IN
    SELECT item_id FROM bill_items WHERE display_id IS NULL ORDER BY bill_id ASC
  LOOP
    UPDATE bill_items SET display_id = 'ITEM-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE item_id = v_item_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('bill_items_display_id_seq', v_counter);
END $$;

ALTER TABLE bill_items ALTER COLUMN display_id SET DEFAULT 'ITEM-' || LPAD(nextval('bill_items_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 22. PAYMENTS TABLE (PAY prefix)
-- ============================================================================

CREATE SEQUENCE payments_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE payments ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_payment_id UUID;
BEGIN
  FOR v_payment_id IN
    SELECT payment_id FROM payments WHERE display_id IS NULL ORDER BY paid_at ASC
  LOOP
    UPDATE payments SET display_id = 'PAY-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE payment_id = v_payment_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('payments_display_id_seq', v_counter);
END $$;

ALTER TABLE payments ALTER COLUMN display_id SET DEFAULT 'PAY-' || LPAD(nextval('payments_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- 23. ORAL_CHART_HISTORY TABLE (OCH prefix)
-- ============================================================================

CREATE SEQUENCE oral_chart_history_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE oral_chart_history ADD COLUMN IF NOT EXISTS display_id TEXT UNIQUE;

DO $$
DECLARE
  v_counter INT := 1;
  v_history_id UUID;
BEGIN
  FOR v_history_id IN
    SELECT history_id FROM oral_chart_history WHERE display_id IS NULL ORDER BY changed_at ASC
  LOOP
    UPDATE oral_chart_history SET display_id = 'OCH-' || LPAD(v_counter::TEXT, 3, '0')
    WHERE history_id = v_history_id;
    v_counter := v_counter + 1;
  END LOOP;
  PERFORM setval('oral_chart_history_display_id_seq', v_counter);
END $$;

ALTER TABLE oral_chart_history ALTER COLUMN display_id SET DEFAULT 'OCH-' || LPAD(nextval('oral_chart_history_display_id_seq')::TEXT, 3, '0');

-- ============================================================================
-- Migration complete - Verify all columns were added
-- ============================================================================

SELECT table_name, column_name 
FROM information_schema.columns
WHERE column_name = 'display_id' AND table_schema = 'public'
ORDER BY table_name;
