-- ============================================================
-- Migration 008 — Atomic Transaction Approval Function
-- ============================================================
-- This function ensures that transaction approval and ledger entry
-- creation happen atomically - either both succeed or both fail.
-- Handles both credit and debit transactions.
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

  -- 3. Create ledger entry based on transaction type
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

-- ============================================================
-- Cleanup: Remove orphaned ledger entries for REJECTED transactions
-- ============================================================
-- This removes ledger entries that were created before the fix
-- for transactions that were later rejected.
-- ============================================================

DELETE FROM ledger_entries
WHERE transaction_id IN (
  SELECT id FROM transactions WHERE status = 'REJECTED'
);

-- ============================================================
-- Cleanup: Remove orphaned ledger entries for PENDING transactions
-- ============================================================
-- This removes ledger entries that were created before the fix
-- for transactions that are still pending.
-- ============================================================

DELETE FROM ledger_entries
WHERE transaction_id IN (
  SELECT id FROM transactions WHERE status = 'PENDING'
);
