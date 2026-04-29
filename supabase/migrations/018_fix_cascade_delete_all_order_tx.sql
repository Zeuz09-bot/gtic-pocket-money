-- ============================================================
-- Migration 018 — Fix Cascade Delete All Order Transactions
-- ============================================================
-- This migration fixes the cascade delete function to delete ALL transactions
-- that reference orders (regardless of transaction session_id) before deleting orders.

CREATE OR REPLACE FUNCTION cascade_delete_session(p_session_id BIGINT)
RETURNS JSON LANGUAGE plpgsql AS $$
DECLARE
  v_session_name TEXT;
BEGIN
  -- Get session name for audit
  SELECT name INTO v_session_name
  FROM academic_sessions
  WHERE id = p_session_id;
  
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Session not found');
  END IF;
  
  -- Check if session is active
  IF (SELECT is_active FROM academic_sessions WHERE id = p_session_id) THEN
    RETURN json_build_object('success', false, 'error', 'Cannot delete active session');
  END IF;
  
  -- Set cascade delete flag to bypass immutability trigger
  PERFORM set_config('app.cascade_delete', 'true', true);
  
  -- Delete ledger entries for transactions in this session
  DELETE FROM ledger_entries
  WHERE transaction_id IN (
    SELECT id FROM transactions WHERE session_id = p_session_id
  );
  
  -- Delete transactions for this session (those without order_id)
  DELETE FROM transactions WHERE session_id = p_session_id AND order_id IS NULL;
  
  -- Delete order items for orders in this session
  DELETE FROM order_items
  WHERE order_id IN (
    SELECT id FROM orders WHERE session_id = p_session_id
  );
  
  -- Delete ALL transactions that reference orders in this session (regardless of transaction session_id)
  DELETE FROM ledger_entries
  WHERE transaction_id IN (
    SELECT id FROM transactions WHERE order_id IN (
      SELECT id FROM orders WHERE session_id = p_session_id
    )
  );
  
  DELETE FROM transactions
  WHERE order_id IN (
    SELECT id FROM orders WHERE session_id = p_session_id
  );
  
  -- Delete orders for this session
  DELETE FROM orders WHERE session_id = p_session_id;
  
  -- Delete class history for this session
  DELETE FROM student_class_history WHERE session_id = p_session_id;
  
  -- Delete students, wallets, and remaining data for this session
  -- First, delete any orders that reference these students (may not have session_id)
  DELETE FROM order_items
  WHERE order_id IN (
    SELECT id FROM orders WHERE student_id IN (
      SELECT id FROM students WHERE session_id = p_session_id
    )
  );
  
  DELETE FROM orders
  WHERE student_id IN (
    SELECT id FROM students WHERE session_id = p_session_id
  );
  
  DELETE FROM ledger_entries
  WHERE transaction_id IN (
    SELECT t.id FROM transactions t
    JOIN wallets w ON t.wallet_id = w.id
    JOIN students s ON w.student_id = s.id
    WHERE s.session_id = p_session_id
  );
  
  DELETE FROM transactions
  WHERE wallet_id IN (
    SELECT w.id FROM wallets w
    JOIN students s ON w.student_id = s.id
    WHERE s.session_id = p_session_id
  );
  
  DELETE FROM wallets
  WHERE student_id IN (
    SELECT id FROM students WHERE session_id = p_session_id
  );
  
  DELETE FROM student_class_history
  WHERE student_id IN (
    SELECT id FROM students WHERE session_id = p_session_id
  );
  
  DELETE FROM students WHERE session_id = p_session_id;
  
  -- Finally delete the session
  DELETE FROM academic_sessions WHERE id = p_session_id;
  
  -- Reset cascade delete flag
  PERFORM set_config('app.cascade_delete', 'false', true);
  
  RETURN json_build_object('success', true, 'session_id', p_session_id, 'session_name', v_session_name);
  
EXCEPTION
  WHEN OTHERS THEN
    -- Reset cascade delete flag on error
    PERFORM set_config('app.cascade_delete', 'false', true);
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$$;
