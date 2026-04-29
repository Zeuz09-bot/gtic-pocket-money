-- ============================================================
-- Migration 011 — Recreate get_wallet_balance safely
-- ============================================================
-- The previous migration may have failed to create the function
-- correctly. We drop and recreate it as plpgsql for safety.
-- ============================================================

DROP FUNCTION IF EXISTS get_wallet_balance(BIGINT);

CREATE OR REPLACE FUNCTION get_wallet_balance(p_wallet_id BIGINT)
RETURNS NUMERIC AS $$
DECLARE
  v_credits NUMERIC;
  v_debits  NUMERIC;
BEGIN
  SELECT COALESCE(SUM(le.amount), 0)
  INTO v_credits
  FROM ledger_entries le
  INNER JOIN transactions t ON le.transaction_id = t.id
  WHERE le.wallet_id = p_wallet_id
    AND le.entry_type = 'credit'
    AND t.status = 'APPROVED';

  SELECT COALESCE(SUM(le.amount), 0)
  INTO v_debits
  FROM ledger_entries le
  INNER JOIN transactions t ON le.transaction_id = t.id
  WHERE le.wallet_id = p_wallet_id
    AND le.entry_type = 'debit'
    AND t.status = 'APPROVED';

  RETURN COALESCE(v_credits, 0) - COALESCE(v_debits, 0);
END;
$$ LANGUAGE plpgsql STABLE;
