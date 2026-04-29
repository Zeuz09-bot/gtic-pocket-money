-- ==============================================================================
-- FINANCIAL SYSTEM ARCHITECTURE UPDATE
-- Run this script in the Supabase SQL Editor (https://supabase.com/dashboard)
-- ==============================================================================

-- 1. DROP ANY "MAGIC" TRIGGERS THAT CAUSE THE BUG
-- This removes the trigger that automatically inserts ledger entries on PENDING transactions.
DO $$
DECLARE
  trigger_name text;
BEGIN
  -- Look for triggers on the transactions table that fire on INSERT
  FOR trigger_name IN 
    SELECT tgname 
    FROM pg_trigger 
    JOIN pg_class ON pg_trigger.tgrelid = pg_class.oid 
    WHERE relname = 'transactions' AND tgname NOT LIKE 'RI_ConstraintTrigger%'
  LOOP
    EXECUTE 'DROP TRIGGER IF EXISTS ' || trigger_name || ' ON transactions CASCADE';
  END LOOP;
END $$;


-- 2. REBUILD THE APPROVE_TRANSACTION RPC (ATOMIC & EXPLICIT)
-- This ensures that ledger entries are ONLY created when the transaction is explicitly APPROVED.
CREATE OR REPLACE FUNCTION approve_transaction(p_transaction_id INT, p_admin_id UUID)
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

  -- 1. Update the transaction state
  UPDATE transactions 
  SET 
    status = 'APPROVED', 
    approved_by = p_admin_id, 
    updated_at = NOW() 
  WHERE id = p_transaction_id;

  -- 2. Explicitly write to the ledger (Single Source of Truth)
  INSERT INTO ledger_entries (wallet_id, transaction_id, entry_type, amount)
  VALUES (v_txn.wallet_id, v_txn.id, v_txn.type, v_txn.amount);

  RETURN json_build_object('success', true, 'transaction_id', p_transaction_id);
END;
$$ LANGUAGE plpgsql;


-- 3. REBUILD THE GET_WALLET_BALANCE RPC (THE SOURCE OF TRUTH)
-- The balance is dynamically calculated entirely from immutable ledger_entries.
CREATE OR REPLACE FUNCTION get_wallet_balance(p_wallet_id INT)
RETURNS DECIMAL AS $$
DECLARE
  v_balance DECIMAL;
BEGIN
  SELECT COALESCE(SUM(
    CASE 
      WHEN entry_type = 'credit' THEN amount 
      WHEN entry_type = 'debit' THEN -amount 
      WHEN entry_type = 'purchase' THEN -amount
      ELSE 0 
    END
  ), 0) INTO v_balance
  FROM ledger_entries
  WHERE wallet_id = p_wallet_id;

  RETURN v_balance;
END;
$$ LANGUAGE plpgsql;
