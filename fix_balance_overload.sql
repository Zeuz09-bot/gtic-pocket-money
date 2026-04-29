-- Run this script in the Supabase SQL Editor to fix the overloaded balance function error

-- 1. DROP BOTH EXISTING FUNCTIONS TO CLEAR THE CONFUSION
DROP FUNCTION IF EXISTS get_wallet_balance(bigint);
DROP FUNCTION IF EXISTS get_wallet_balance(integer);

-- 2. RECREATE THE CORRECT FUNCTION
CREATE OR REPLACE FUNCTION get_wallet_balance(p_wallet_id BIGINT)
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
