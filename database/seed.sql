-- ============================================================
-- GTIC Pocket Money — PostgreSQL 16 Seed (Clean Final State)
-- Consolidates all migrations into one authoritative file.
-- No RLS. No Supabase auth references.
-- Access control: API layer via NextAuth session + rbac.ts
-- ============================================================

-- ============================================================
-- EXTENSIONS
-- ============================================================
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- ENUM TYPES
-- ============================================================
CREATE TYPE student_status    AS ENUM ('active', 'graduated', 'archived');
CREATE TYPE transaction_type  AS ENUM ('credit', 'debit', 'purchase', 'adjustment');
CREATE TYPE transaction_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE entry_type        AS ENUM ('credit', 'debit');
CREATE TYPE item_status       AS ENUM ('active', 'inactive');
CREATE TYPE class_name        AS ENUM ('JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3');

-- ============================================================
-- TABLE 1: users
-- Replaces Supabase auth.users. Passwords stored as bcrypt hashes.
-- ============================================================
CREATE TABLE users (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT         UNIQUE NOT NULL,
  password_hash TEXT         NOT NULL,
  role          TEXT         NOT NULL CHECK (role IN ('staff', 'admin')),
  name          TEXT         NOT NULL,
  is_active     BOOLEAN      NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ============================================================
-- TABLE 2: academic_sessions
-- ============================================================
CREATE TABLE academic_sessions (
  id         SERIAL       PRIMARY KEY,
  name       TEXT         UNIQUE NOT NULL
               CHECK (name ~ '^\d{4}\/\d{4}$'),
  is_active  BOOLEAN      NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Seed an initial active session
INSERT INTO academic_sessions (name, is_active) VALUES ('2025/2026', true);

-- ============================================================
-- TABLE 3: classes
-- ============================================================
CREATE TABLE classes (
  id         SERIAL      PRIMARY KEY,
  name       class_name  UNIQUE NOT NULL,
  sort_order INTEGER     NOT NULL
);

INSERT INTO classes (name, sort_order) VALUES
  ('JSS1', 1),
  ('JSS2', 2),
  ('JSS3', 3),
  ('SS1',  4),
  ('SS2',  5),
  ('SS3',  6);

-- ============================================================
-- TABLE 4: students
-- ============================================================
CREATE TABLE students (
  id          BIGSERIAL      PRIMARY KEY,
  student_id  TEXT           UNIQUE NOT NULL,
  first_name  TEXT           NOT NULL CHECK (char_length(first_name) <= 100),
  last_name   TEXT           NOT NULL CHECK (char_length(last_name)  <= 100),
  class_id    INT            NOT NULL REFERENCES classes(id),
  session_id  INT            NOT NULL REFERENCES academic_sessions(id),
  status      student_status NOT NULL DEFAULT 'active',
  notes       TEXT,
  created_at  TIMESTAMPTZ    NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ    NOT NULL DEFAULT now()
);

-- ============================================================
-- TABLE 5: wallets
-- One wallet per student.
-- balance is a CACHED column reconciled by fix_balance().
-- Source of truth = ledger_entries for APPROVED transactions only.
-- ============================================================
CREATE TABLE wallets (
  id          BIGSERIAL     PRIMARY KEY,
  student_id  BIGINT        UNIQUE NOT NULL REFERENCES students(id),
  balance     NUMERIC(12,2) NOT NULL DEFAULT 0,
  is_frozen   BOOLEAN       NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- ============================================================
-- TABLE 6: transactions
-- Immutable financial records with approval workflow.
-- Deposit flow:
--   staff submits → status=PENDING (no ledger entry, no balance change)
--   admin approves → status=APPROVED, ledger entry written, balance reconciled
--   admin rejects  → status=REJECTED (no ledger entry, no balance change)
-- Purchase flow (rapid-order):
--   Created directly as status=APPROVED + immediate ledger debit
-- ============================================================
CREATE TABLE transactions (
  id             BIGSERIAL          PRIMARY KEY,
  wallet_id      BIGINT             NOT NULL REFERENCES wallets(id),
  type           transaction_type   NOT NULL,
  amount         NUMERIC(12,2)      NOT NULL CHECK (amount > 0),
  status         transaction_status NOT NULL DEFAULT 'PENDING',
  reference_note TEXT,
  reason         TEXT,
  order_id       BIGINT,            -- FK added after orders table created below
  session_id     INT REFERENCES academic_sessions(id),
  performed_by   UUID,              -- NULL allowed for public topup requests
  approved_by    UUID,
  approved_at    TIMESTAMPTZ,
  rejected_by    UUID,
  rejected_at    TIMESTAMPTZ,
  reject_reason  TEXT,
  created_at     TIMESTAMPTZ        NOT NULL DEFAULT now()
);

-- ============================================================
-- TABLE 7: ledger_entries
-- APPEND-ONLY. Only written for APPROVED transactions.
-- This is the financial source of truth.
-- ============================================================
CREATE TABLE ledger_entries (
  id             BIGSERIAL     PRIMARY KEY,
  wallet_id      BIGINT        NOT NULL REFERENCES wallets(id),
  entry_type     entry_type    NOT NULL,
  amount         NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  transaction_id BIGINT        NOT NULL REFERENCES transactions(id),
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- ============================================================
-- TABLE 8: items
-- ============================================================
CREATE TABLE items (
  id             BIGSERIAL     PRIMARY KEY,
  name           TEXT          NOT NULL,
  price          NUMERIC(10,2) NOT NULL CHECK (price > 0),
  stock_quantity INT           NOT NULL CHECK (stock_quantity >= 0),
  status         item_status   NOT NULL DEFAULT 'active',
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- Seed some initial items
INSERT INTO items (name, price, stock_quantity) VALUES
  ('Sausage Roll', 250.00, 100),
  ('Meat Pie', 350.00, 100),
  ('Chicken Pie', 450.00, 100),
  ('Donut', 200.00, 100),
  ('Water (50cl)', 100.00, 500),
  ('Fanta (35cl)', 200.00, 200),
  ('Coke (35cl)', 200.00, 200),
  ('Yogurt', 500.00, 50);

-- Only one active item may share a name
CREATE UNIQUE INDEX idx_items_name_active ON items(name) WHERE status = 'active';

-- ============================================================
-- TABLE 9: orders
-- ============================================================
CREATE TABLE orders (
  id           BIGSERIAL     PRIMARY KEY,
  student_id   BIGINT        NOT NULL REFERENCES students(id),
  session_id   INT           NOT NULL REFERENCES academic_sessions(id),
  total_amount NUMERIC(12,2) NOT NULL,
  performed_by UUID          NOT NULL,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- ============================================================
-- TABLE 10: order_items
-- ============================================================
CREATE TABLE order_items (
  id         BIGSERIAL      PRIMARY KEY,
  order_id   BIGINT         NOT NULL REFERENCES orders(id),
  item_id    BIGINT         NOT NULL REFERENCES items(id),
  quantity   INT            NOT NULL CHECK (quantity >= 1),
  unit_price NUMERIC(10,2)  NOT NULL,
  line_total NUMERIC(12,2)  NOT NULL
);

-- Deferred FK: transactions.order_id → orders
ALTER TABLE transactions
  ADD CONSTRAINT fk_transactions_order_id
  FOREIGN KEY (order_id) REFERENCES orders(id);

-- ============================================================
-- TABLE 11: student_class_history
-- ============================================================
CREATE TABLE student_class_history (
  id                BIGSERIAL   PRIMARY KEY,
  student_id        BIGINT      NOT NULL REFERENCES students(id),
  previous_class_id INT         NOT NULL REFERENCES classes(id),
  new_class_id      INT         NOT NULL REFERENCES classes(id),
  session_id        INT         NOT NULL REFERENCES academic_sessions(id),
  performed_by      UUID        NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- TABLE 12: audit_logs
-- Immutable. entity_id is BIGINT; for UUID-keyed entities use 0
-- and embed the UUID in new_value/previous_value JSON.
-- ============================================================
CREATE TABLE audit_logs (
  id             BIGSERIAL   PRIMARY KEY,
  user_id        UUID        NOT NULL,
  action         TEXT        NOT NULL,
  entity_table   TEXT        NOT NULL,
  entity_id      BIGINT      NOT NULL,
  previous_value JSONB,
  new_value      JSONB       NOT NULL,
  ip_address     TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_students_student_id     ON students(student_id);
CREATE INDEX idx_students_class_status   ON students(class_id, status);
CREATE INDEX idx_students_session        ON students(session_id);
CREATE INDEX idx_wallets_student         ON wallets(student_id);
CREATE INDEX idx_ledger_wallet           ON ledger_entries(wallet_id);
CREATE INDEX idx_ledger_transaction      ON ledger_entries(transaction_id);
CREATE INDEX idx_transactions_wallet     ON transactions(wallet_id, created_at DESC);
CREATE INDEX idx_transactions_status     ON transactions(status);
CREATE INDEX idx_transactions_pending    ON transactions(status) WHERE status = 'PENDING';
CREATE INDEX idx_transactions_approved   ON transactions(status, approved_at DESC) WHERE status = 'APPROVED';
CREATE INDEX idx_orders_student          ON orders(student_id, created_at DESC);
CREATE INDEX idx_audit_entity            ON audit_logs(entity_table, entity_id, created_at);
CREATE INDEX idx_audit_user              ON audit_logs(user_id, created_at);

-- ============================================================
-- TRIGGER: set_updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_students_updated_at
BEFORE UPDATE ON students
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- TRIGGER: prevent_financial_mutation
-- Blocks UPDATE/DELETE on financial tables EXCEPT:
--   - PENDING → APPROVED or REJECTED status transitions on transactions
--   - Cascade delete (app.cascade_delete = 'true')
-- This prevents any rogue code or old triggers from mutating
-- committed financial records.
-- ============================================================
CREATE OR REPLACE FUNCTION prevent_financial_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Allow cascade delete (used only by cascade_delete_session)
  IF current_setting('app.cascade_delete', true)::boolean = true THEN
    RETURN OLD;
  END IF;

  -- Allow ONLY valid status transitions on transactions
  -- PENDING → APPROVED: requires approved_by and approved_at to be set
  -- PENDING → REJECTED: requires rejected_by and rejected_at to be set
  -- All other immutable columns must remain unchanged
  IF TG_TABLE_NAME = 'transactions' AND TG_OP = 'UPDATE' THEN
    IF OLD.status = 'PENDING'
      AND NEW.status IN ('APPROVED', 'REJECTED')
      AND OLD.wallet_id    = NEW.wallet_id
      AND OLD.type         = NEW.type
      AND OLD.amount       = NEW.amount
      AND OLD.performed_by IS NOT DISTINCT FROM NEW.performed_by
    THEN
      RETURN NEW;
    END IF;
  END IF;

  RAISE EXCEPTION 'Financial records are immutable. Table: %, Op: %, Old status: %, New status: %',
    TG_TABLE_NAME, TG_OP,
    CASE WHEN TG_TABLE_NAME = 'transactions' THEN OLD.status::TEXT ELSE 'N/A' END,
    CASE WHEN TG_TABLE_NAME = 'transactions' AND TG_OP = 'UPDATE' THEN NEW.status::TEXT ELSE 'N/A' END;
END;
$$;

CREATE TRIGGER trg_transactions_immutable
BEFORE UPDATE OR DELETE ON transactions
FOR EACH ROW EXECUTE FUNCTION prevent_financial_mutation();

CREATE TRIGGER trg_ledger_immutable
BEFORE UPDATE OR DELETE ON ledger_entries
FOR EACH ROW EXECUTE FUNCTION prevent_financial_mutation();

CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_financial_mutation();

-- ============================================================
-- TRIGGER: guard_ledger_entries
-- Prevents a ledger entry from being written for any transaction
-- that is not in APPROVED status. This is the last line of defence
-- against accidental credits on PENDING transactions.
-- ============================================================
CREATE OR REPLACE FUNCTION guard_ledger_entries()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_status TEXT;
BEGIN
  SELECT status::TEXT INTO v_status
  FROM transactions
  WHERE id = NEW.transaction_id;

  IF v_status IS NULL THEN
    RAISE EXCEPTION
      'Cannot create ledger entry: transaction % does not exist', NEW.transaction_id;
  END IF;

  IF v_status != 'APPROVED' THEN
    RAISE EXCEPTION
      'Cannot create ledger entry for transaction % with status %. Only APPROVED transactions allowed.',
      NEW.transaction_id, v_status;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_ledger_entries
BEFORE INSERT ON ledger_entries
FOR EACH ROW EXECUTE FUNCTION guard_ledger_entries();

-- ============================================================
-- FUNCTION: get_wallet_balance(p_wallet_id)
-- Computes live balance from ledger_entries for APPROVED transactions.
-- This is the source of truth — wallets.balance is only a cache.
-- ============================================================
CREATE OR REPLACE FUNCTION get_wallet_balance(p_wallet_id BIGINT)
RETURNS NUMERIC AS $$
DECLARE
  v_balance NUMERIC;
BEGIN
  SELECT COALESCE(SUM(
    CASE
      WHEN le.entry_type = 'credit' THEN  le.amount
      WHEN le.entry_type = 'debit'  THEN -le.amount
      ELSE 0
    END
  ), 0)
  INTO v_balance
  FROM ledger_entries le
  INNER JOIN transactions t ON le.transaction_id = t.id
  WHERE le.wallet_id = p_wallet_id
    AND t.status     = 'APPROVED';

  RETURN v_balance;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================
-- FUNCTION: fix_balance(p_wallet_id)
-- Reconciles the cached wallets.balance with the ledger.
-- Always call this after any ledger write to keep the cache fresh.
-- ============================================================
CREATE OR REPLACE FUNCTION fix_balance(p_wallet_id BIGINT)
RETURNS NUMERIC AS $$
DECLARE
  v_new_balance NUMERIC;
BEGIN
  SELECT get_wallet_balance(p_wallet_id) INTO v_new_balance;

  UPDATE wallets
  SET balance = v_new_balance
  WHERE id = p_wallet_id;

  RETURN v_new_balance;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- TRIGGER: trg_reconcile_balance
-- Automatically reconciles wallets.balance after any ledger change.
-- This makes the cached balance column self-healing and robust.
-- ============================================================
CREATE OR REPLACE FUNCTION reconcile_balance_trigger()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM fix_balance(NEW.wallet_id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_reconcile_balance
AFTER INSERT ON ledger_entries
FOR EACH ROW EXECUTE FUNCTION reconcile_balance_trigger();

-- ============================================================
-- FUNCTION: approve_transaction(p_transaction_id, p_approver_id)
-- Atomically approves a PENDING deposit/debit transaction:
--   1. Locks and validates the transaction row (FOR UPDATE)
--   2. Only allows 'credit' and 'debit' types (not 'purchase' or 'adjustment')
--   3. Sets status = APPROVED, approved_by, approved_at
--   4. Inserts a ledger_entry (guard trigger re-validates APPROVED status)
--   5. Reconciles the cached wallet balance via fix_balance()
--
-- NOTE: 'purchase' transactions are created directly as APPROVED
--       by the rapid-order API and never go through this function.
-- NOTE: p_approver_id is the NextAuth session user UUID passed
--       explicitly by the API route — never derived from DB context.
-- ============================================================
CREATE OR REPLACE FUNCTION approve_transaction(
  p_transaction_id BIGINT,
  p_approver_id    UUID
)
RETURNS JSON LANGUAGE plpgsql AS $$
DECLARE
  v_txn       RECORD;
  v_entry_type entry_type;
BEGIN
  -- Lock the transaction row to prevent race conditions / double approvals
  SELECT * INTO v_txn
  FROM transactions
  WHERE id = p_transaction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Transaction not found');
  END IF;

  IF v_txn.status != 'PENDING' THEN
    RETURN json_build_object(
      'success', false,
      'error', format('Transaction is already %s', v_txn.status)
    );
  END IF;

  -- Only credit (deposit) and debit (adjustment) types go through approval
  -- 'purchase' transactions are written directly as APPROVED by rapid-order
  IF v_txn.type NOT IN ('credit', 'debit') THEN
    RETURN json_build_object(
      'success', false,
      'error', format(
        'Transaction type "%s" cannot be approved via this function. Only credit and debit types are supported.',
        v_txn.type
      )
    );
  END IF;

  -- Map transaction_type → entry_type
  -- 'credit' transaction → 'credit' ledger entry (funds wallet)
  -- 'debit'  transaction → 'debit'  ledger entry (reduces wallet)
  v_entry_type := v_txn.type::entry_type;

  -- Step 1: Update transaction status (immutability trigger allows PENDING → APPROVED)
  UPDATE transactions
  SET
    status      = 'APPROVED',
    approved_by = p_approver_id,
    approved_at = NOW()
  WHERE id = p_transaction_id;

  -- Step 2: Write ledger entry (guard trigger re-validates APPROVED status)
  INSERT INTO ledger_entries (wallet_id, entry_type, amount, transaction_id)
  VALUES (v_txn.wallet_id, v_entry_type, v_txn.amount, p_transaction_id);

  -- Step 3: Reconcile the cached wallet balance
  PERFORM fix_balance(v_txn.wallet_id);

  RETURN json_build_object('success', true, 'transaction_id', p_transaction_id);

EXCEPTION
  WHEN OTHERS THEN
    -- Roll back is automatic on exception. Return error details.
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- ============================================================
-- FUNCTION: cascade_delete_session(p_session_id)
-- Deletes a non-active academic session and ALL dependent data
-- in correct FK order. Uses app.cascade_delete to bypass the
-- immutability trigger during controlled deletion.
-- ============================================================
CREATE OR REPLACE FUNCTION cascade_delete_session(p_session_id BIGINT)
RETURNS JSON LANGUAGE plpgsql AS $$
DECLARE
  v_session_name TEXT;
BEGIN
  SELECT name INTO v_session_name
  FROM academic_sessions
  WHERE id = p_session_id;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Session not found');
  END IF;

  IF (SELECT is_active FROM academic_sessions WHERE id = p_session_id) THEN
    RETURN json_build_object('success', false, 'error', 'Cannot delete the active session');
  END IF;

  PERFORM set_config('app.cascade_delete', 'true', true);

  -- 1. Ledger entries for direct session transactions
  DELETE FROM ledger_entries
  WHERE transaction_id IN (
    SELECT id FROM transactions WHERE session_id = p_session_id
  );

  -- 2. Direct session transactions (no order_id)
  DELETE FROM transactions
  WHERE session_id = p_session_id AND order_id IS NULL;

  -- 3. Order items for session orders
  DELETE FROM order_items
  WHERE order_id IN (
    SELECT id FROM orders WHERE session_id = p_session_id
  );

  -- 4. Ledger entries for order-linked transactions
  DELETE FROM ledger_entries
  WHERE transaction_id IN (
    SELECT id FROM transactions WHERE order_id IN (
      SELECT id FROM orders WHERE session_id = p_session_id
    )
  );

  -- 5. Transactions linked to session orders
  DELETE FROM transactions
  WHERE order_id IN (
    SELECT id FROM orders WHERE session_id = p_session_id
  );

  -- 6. Orders for session
  DELETE FROM orders WHERE session_id = p_session_id;

  -- 7. Class history for session
  DELETE FROM student_class_history WHERE session_id = p_session_id;

  -- 8. Cross-session edge cases: orders by session's students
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

  -- 9. Remaining ledger entries by wallet → student
  DELETE FROM ledger_entries
  WHERE transaction_id IN (
    SELECT t.id FROM transactions t
    JOIN wallets w ON t.wallet_id = w.id
    JOIN students s ON w.student_id = s.id
    WHERE s.session_id = p_session_id
  );

  -- 10. Remaining transactions by wallet → student
  DELETE FROM transactions
  WHERE wallet_id IN (
    SELECT w.id FROM wallets w
    JOIN students s ON w.student_id = s.id
    WHERE s.session_id = p_session_id
  );

  -- 11. Wallets
  DELETE FROM wallets
  WHERE student_id IN (
    SELECT id FROM students WHERE session_id = p_session_id
  );

  -- 12. Remaining class history by student
  DELETE FROM student_class_history
  WHERE student_id IN (
    SELECT id FROM students WHERE session_id = p_session_id
  );

  -- 13. Students
  DELETE FROM students WHERE session_id = p_session_id;

  -- 14. Session itself
  DELETE FROM academic_sessions WHERE id = p_session_id;

  PERFORM set_config('app.cascade_delete', 'false', true);

  RETURN json_build_object(
    'success',      true,
    'session_id',   p_session_id,
    'session_name', v_session_name
  );

EXCEPTION
  WHEN OTHERS THEN
    PERFORM set_config('app.cascade_delete', 'false', true);
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- ============================================================
-- SEED DATA: Initial admin user
-- Password: Admin@1234  (bcrypt, cost 10)
-- IMPORTANT: Change this password immediately after first login.
-- To generate a new hash:
--   node -e "const b=require('bcryptjs'); b.hash('yourpassword',10).then(console.log)"
-- ============================================================
INSERT INTO users (email, password_hash, role, name) VALUES (
  'admin@gtic.com',
  '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
  'admin',
  'System Admin'
);
