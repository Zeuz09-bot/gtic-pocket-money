-- Run this script in the Supabase SQL Editor to fix the approve function

-- 1. DROP EXISTING FUNCTION TO CLEAR OVERLOADS
DROP FUNCTION IF EXISTS approve_transaction(bigint, uuid);
DROP FUNCTION IF EXISTS approve_transaction(integer, uuid);

-- 2. RECREATE WITHOUT 'updated_at'
CREATE OR REPLACE FUNCTION approve_transaction(p_transaction_id BIGINT, p_admin_id UUID)
RETURNS JSON AS $$
DECLARE
  v_txn RECORD;
BEGIN
  -- Lock the transaction row to prevent race conditions or double-approvals
  SELECT * INTO v_txn FROM transactions WHERE id = p_transaction_id FOR UPDATE;

  -- Ensure it hasn't already been approved or rejected
  IF v_txn.status != 'PENDING' THEN
    RETURN json_build_object('success', false, 'error', 'Transaction is no longer PENDING');
  END IF;

  -- 1. Update the transaction state (removed updated_at)
  UPDATE transactions 
  SET 
    status = 'APPROVED', 
    approved_by = p_admin_id,
    approved_at = NOW()
  WHERE id = p_transaction_id;

  -- 2. Explicitly write to the ledger (Single Source of Truth)
  INSERT INTO ledger_entries (wallet_id, transaction_id, entry_type, amount)
  VALUES (v_txn.wallet_id, v_txn.id, v_txn.type, v_txn.amount);

  RETURN json_build_object('success', true, 'transaction_id', p_transaction_id);
END;
$$ LANGUAGE plpgsql;
