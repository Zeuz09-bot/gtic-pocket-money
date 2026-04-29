-- ============================================================
-- Migration 010 — Fix get_wallet_balance to only count APPROVED
-- ============================================================
-- The balance function was counting ALL ledger entries including
-- those linked to REJECTED or PENDING transactions. This caused
-- the displayed balance to be wrong.
-- 
-- Now it only sums ledger entries where the parent transaction
-- has status = 'APPROVED'.
-- ============================================================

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
