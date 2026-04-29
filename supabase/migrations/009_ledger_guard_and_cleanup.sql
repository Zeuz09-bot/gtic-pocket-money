-- ============================================================
-- Migration 009 — Ledger Entry Guard & Orphan Cleanup
-- ============================================================
-- 1. Removes ALL ledger entries linked to non-APPROVED transactions
-- 2. Adds a database trigger that PREVENTS inserting ledger entries
--    for any transaction that is NOT APPROVED
-- 3. Drops any rogue auto-credit trigger on transactions table if exists
-- ============================================================

-- ---- STEP 1: Drop any rogue trigger that auto-creates ledger entries ----
DO $$
BEGIN
  -- Drop trigger if it exists on transactions table
  IF EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'trg_auto_ledger_on_transaction' 
    OR tgname LIKE '%transaction%ledger%'
    OR tgname LIKE '%auto%ledger%'
  ) THEN
    DROP TRIGGER IF EXISTS trg_auto_ledger_on_transaction ON transactions;
  END IF;
END
$$;

-- ---- STEP 2: Clean up ALL orphaned ledger entries ----
-- Remove ledger entries for REJECTED transactions
DELETE FROM ledger_entries
WHERE transaction_id IN (
  SELECT id FROM transactions WHERE status = 'REJECTED'
);

-- Remove ledger entries for PENDING transactions  
DELETE FROM ledger_entries
WHERE transaction_id IN (
  SELECT id FROM transactions WHERE status = 'PENDING'
);

-- Remove ledger entries for transactions with no status (shouldn't exist, but safety)
DELETE FROM ledger_entries
WHERE transaction_id IN (
  SELECT id FROM transactions WHERE status IS NULL
);

-- ---- STEP 3: Fix get_wallet_balance to only count APPROVED transactions ----
CREATE OR REPLACE FUNCTION get_wallet_balance(p_wallet_id BIGINT)
RETURNS NUMERIC LANGUAGE sql STABLE AS $$
  SELECT
    COALESCE(SUM(CASE WHEN le.entry_type = 'credit' THEN le.amount ELSE 0 END), 0)
    -
    COALESCE(SUM(CASE WHEN le.entry_type = 'debit'  THEN le.amount ELSE 0 END), 0)
  FROM ledger_entries le
  INNER JOIN transactions t ON le.transaction_id = t.id
  WHERE le.wallet_id = p_wallet_id
    AND t.status = 'APPROVED';
$$;

-- ---- STEP 4: Create guard function to prevent future orphans ----
CREATE OR REPLACE FUNCTION guard_ledger_entries()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_status TEXT;
BEGIN
  -- Get the status of the associated transaction
  SELECT status INTO v_status
  FROM transactions
  WHERE id = NEW.transaction_id;

  -- Only allow ledger entries for APPROVED transactions
  IF v_status IS NULL OR v_status != 'APPROVED' THEN
    RAISE EXCEPTION 'Cannot create ledger entry for transaction % with status % — only APPROVED transactions can have ledger entries', 
      NEW.transaction_id, COALESCE(v_status, 'NULL');
  END IF;

  RETURN NEW;
END;
$$;

-- ---- STEP 5: Attach guard trigger to ledger_entries ----
DROP TRIGGER IF EXISTS trg_guard_ledger_entries ON ledger_entries;
CREATE TRIGGER trg_guard_ledger_entries
BEFORE INSERT ON ledger_entries
FOR EACH ROW EXECUTE FUNCTION guard_ledger_entries();

-- ---- STEP 6: Verify cleanup by checking balance for affected wallets ----
-- This shows wallets that had orphaned entries removed
-- SELECT wallet_id, get_wallet_balance(wallet_id) as corrected_balance
-- FROM ledger_entries le
-- JOIN transactions t ON le.transaction_id = t.id
-- WHERE t.status IN ('PENDING', 'REJECTED')
-- GROUP BY wallet_id;
