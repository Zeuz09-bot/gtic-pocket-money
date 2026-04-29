-- ============================================================
-- Direct Fix for MUSA JACOB's balance issue
-- ============================================================
-- This script finds and removes any orphaned ledger entries
-- and verifies the balance calculation
-- ============================================================

-- 1. Find MUSA JACOB's wallet ID
SELECT s.id as student_id, s.student_id, s.first_name, s.last_name, w.id as wallet_id
FROM students s
LEFT JOIN wallets w ON s.id = w.student_id
WHERE s.first_name = 'MUSA' AND s.last_name = 'JACOB';

-- 2. Check all ledger entries for this wallet
-- Replace WALLET_ID with the actual wallet ID from above
SELECT le.*, t.status as transaction_status
FROM ledger_entries le
LEFT JOIN transactions t ON le.transaction_id = t.id
WHERE le.wallet_id = WALLET_ID;

-- 3. Delete orphaned ledger entries (entries for REJECTED or PENDING transactions)
DELETE FROM ledger_entries
WHERE wallet_id = WALLET_ID
AND transaction_id IN (
  SELECT id FROM transactions WHERE status IN ('REJECTED', 'PENDING')
);

-- 4. Verify the balance is now correct
SELECT get_wallet_balance(WALLET_ID) as corrected_balance;
