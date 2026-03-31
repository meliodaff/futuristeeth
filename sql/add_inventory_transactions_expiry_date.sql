-- Add expiry_date support for inventory batch expiration reminders.
ALTER TABLE public.inventory_transactions
ADD COLUMN IF NOT EXISTS expiry_date DATE;

CREATE INDEX IF NOT EXISTS idx_inventory_transactions_expiry_date
ON public.inventory_transactions (expiry_date);