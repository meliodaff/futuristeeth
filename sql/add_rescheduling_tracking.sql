-- Add rescheduling tracking fields to appointments table
ALTER TABLE appointments
ADD COLUMN IF NOT EXISTS rescheduled_by UUID REFERENCES receptionists(receptionist_id),
ADD COLUMN IF NOT EXISTS rescheduled_at TIMESTAMP WITH TIME ZONE;
