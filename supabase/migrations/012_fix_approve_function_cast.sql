-- ============================================================
-- Migration 012 — Fix approve_transaction type cast
-- ============================================================
-- The function was trying to insert transaction_type (credit/debit/purchase/adjustment)
-- into entry_type (credit/debit) without a cast. PostgreSQL sees these as different types.
-- This adds the explicit cast.
-- ============================================================

CREATE OR REPLACE FUNCTION approve_transaction(p_transaction_id BIGINT, p_admin_id UUID)
RETURNS JSON LANGUAGE plpgsql AS $$
DECLARE
  v_txn RECORD;
  v_wallet_id BIGINT;
  v_amount NUMERIC;
  v_txn_type TEXT;
BEGIN
  -- 1. Fetch and lock the transaction
  SELECT * INTO v_txn
  FROM transactions
  WHERE id = p_transaction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Transaction not found');
  END IF;

  IF v_txn.status != 'PENDING' THEN
    RETURN json_build_object('success', false, 'error', 'Transaction is not pending');
  END IF;

  v_wallet_id := v_txn.wallet_id;
  v_amount := v_txn.amount;
  v_txn_type := v_txn.type;

  -- 2. Update transaction status to APPROVED
  UPDATE transactions
  SET status = 'APPROVED',
      approved_by = p_admin_id,
      approved_at = NOW()
  WHERE id = p_transaction_id;

  -- 3. Create ledger entry based on transaction type (with explicit cast)
  INSERT INTO ledger_entries (wallet_id, entry_type, amount, transaction_id)
  VALUES (v_wallet_id, v_txn_type::entry_type, v_amount, p_transaction_id);

  -- 4. Return success
  RETURN json_build_object('success', true, 'transaction_id', p_transaction_id);

EXCEPTION
  WHEN OTHERS THEN
    -- Any error rolls back both operations automatically
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$$;
