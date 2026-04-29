-- ============================================================
-- Migration 006 — Row Level Security Policies
-- ============================================================

-- ---- HELPER: check role from JWT metadata ----
-- Supabase stores custom claims in auth.jwt() -> user_metadata
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT COALESCE(
    auth.jwt() -> 'user_metadata' ->> 'role',
    ''
  );
$$;

-- ============================================================
-- Enable RLS on all application tables
-- ============================================================
ALTER TABLE classes               ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_sessions     ENABLE ROW LEVEL SECURITY;
ALTER TABLE students              ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallets               ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_entries        ENABLE ROW LEVEL SECURITY;
ALTER TABLE items                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders                ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items           ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_class_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs            ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- REFERENCE / LOOKUP TABLES (classes, academic_sessions)
-- All authenticated users can read; only managers can write.
-- ============================================================
CREATE POLICY "auth users can select classes"
  ON classes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "managers can insert classes"
  ON classes FOR INSERT
  TO authenticated
  WITH CHECK (get_user_role() = 'manager');

CREATE POLICY "auth users can select sessions"
  ON academic_sessions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "managers can insert sessions"
  ON academic_sessions FOR INSERT
  TO authenticated
  WITH CHECK (get_user_role() = 'manager');

-- ============================================================
-- STUDENTS
-- ============================================================
CREATE POLICY "auth users can select students"
  ON students FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "managers can insert students"
  ON students FOR INSERT
  TO authenticated
  WITH CHECK (get_user_role() = 'manager');

CREATE POLICY "managers can update students"
  ON students FOR UPDATE
  TO authenticated
  USING (get_user_role() = 'manager')
  WITH CHECK (get_user_role() = 'manager');

-- ============================================================
-- WALLETS
-- ============================================================
CREATE POLICY "auth users can select wallets"
  ON wallets FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "managers can insert wallets"
  ON wallets FOR INSERT
  TO authenticated
  WITH CHECK (get_user_role() = 'manager');

CREATE POLICY "managers can update wallets"
  ON wallets FOR UPDATE
  TO authenticated
  USING (get_user_role() = 'manager')
  WITH CHECK (get_user_role() = 'manager');

-- ============================================================
-- TRANSACTIONS — append-only for all authenticated users
-- ============================================================
CREATE POLICY "auth users can select transactions"
  ON transactions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "auth users can insert transactions"
  ON transactions FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- No UPDATE or DELETE policies — enforced by immutability trigger too

-- ============================================================
-- LEDGER ENTRIES — append-only for all authenticated users
-- ============================================================
CREATE POLICY "auth users can select ledger_entries"
  ON ledger_entries FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "auth users can insert ledger_entries"
  ON ledger_entries FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- ============================================================
-- ITEMS
-- ============================================================
CREATE POLICY "auth users can select items"
  ON items FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "managers can insert items"
  ON items FOR INSERT
  TO authenticated
  WITH CHECK (get_user_role() = 'manager');

CREATE POLICY "managers can update items"
  ON items FOR UPDATE
  TO authenticated
  USING (get_user_role() = 'manager')
  WITH CHECK (get_user_role() = 'manager');

-- ============================================================
-- ORDERS
-- ============================================================
CREATE POLICY "auth users can select orders"
  ON orders FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "managers can insert orders"
  ON orders FOR INSERT
  TO authenticated
  WITH CHECK (get_user_role() = 'manager');

-- ============================================================
-- ORDER ITEMS
-- ============================================================
CREATE POLICY "auth users can select order_items"
  ON order_items FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "managers can insert order_items"
  ON order_items FOR INSERT
  TO authenticated
  WITH CHECK (get_user_role() = 'manager');

-- ============================================================
-- STUDENT CLASS HISTORY — append-only
-- ============================================================
CREATE POLICY "auth users can select class_history"
  ON student_class_history FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "managers can insert class_history"
  ON student_class_history FOR INSERT
  TO authenticated
  WITH CHECK (get_user_role() = 'manager');

-- ============================================================
-- AUDIT LOGS — append-only; all authenticated users can read
-- ============================================================
CREATE POLICY "auth users can select audit_logs"
  ON audit_logs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "auth users can insert audit_logs"
  ON audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (true);
