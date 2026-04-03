-- Add expiry_date support for inventory batch expiration reminders.
ALTER TABLE public.inventory_transactions
ADD COLUMN IF NOT EXISTS expiry_date DATE;

CREATE INDEX IF NOT EXISTS idx_inventory_transactions_expiry_date
ON public.inventory_transactions (expiry_date);

-- Enable RLS on inventory_transactions
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to update inventory_transactions
CREATE POLICY "authenticated_can_update_inventory_transactions" ON public.inventory_transactions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);