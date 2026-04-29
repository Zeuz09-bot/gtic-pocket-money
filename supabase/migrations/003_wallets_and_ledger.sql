-- ============================================================
-- Migration 003 — Wallets & Ledger (IMMUTABLE financial tables)
-- ============================================================

-- ---- WALLETS TABLE ----
CREATE TABLE wallets (
  id         BIGSERIAL PRIMARY KEY,
  student_id BIGINT UNIQUE NOT NULL REFERENCES students(id),
  is_frozen  BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- TRANSACTIONS TABLE ----
CREATE TABLE transactions (
  id             BIGSERIAL PRIMARY KEY,
  wallet_id      BIGINT NOT NULL REFERENCES wallets(id),
  type           transaction_type NOT NULL,
  amount         NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  reference_note TEXT,
  reason         TEXT,
  order_id       BIGINT,          -- nullable FK; orders table created in migration 004
  performed_by   UUID NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- LEDGER ENTRIES TABLE ----
CREATE TABLE ledger_entries (
  id             BIGSERIAL PRIMARY KEY,
  wallet_id      BIGINT NOT NULL REFERENCES wallets(id),
  entry_type     entry_type NOT NULL,
  amount         NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  transaction_id BIGINT NOT NULL REFERENCES transactions(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- IMMUTABILITY TRIGGERS ----

-- Prevent UPDATE/DELETE on transactions
CREATE OR REPLACE FUNCTION prevent_financial_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Financial records are immutable';
END;
$$;

CREATE TRIGGER trg_transactions_immutable
BEFORE UPDATE OR DELETE ON transactions
FOR EACH ROW EXECUTE FUNCTION prevent_financial_mutation();

CREATE TRIGGER trg_ledger_immutable
BEFORE UPDATE OR DELETE ON ledger_entries
FOR EACH ROW EXECUTE FUNCTION prevent_financial_mutation();

-- ---- INDEXES ----
CREATE INDEX idx_ledger_wallet             ON ledger_entries(wallet_id);
CREATE INDEX idx_transactions_wallet_date  ON transactions(wallet_id, created_at DESC);

-- ---- WALLET BALANCE FUNCTION ----
CREATE OR REPLACE FUNCTION get_wallet_balance(p_wallet_id BIGINT)
RETURNS NUMERIC LANGUAGE sql STABLE AS $$
  SELECT
    COALESCE(SUM(CASE WHEN entry_type = 'credit' THEN amount ELSE 0 END), 0)
    -
    COALESCE(SUM(CASE WHEN entry_type = 'debit'  THEN amount ELSE 0 END), 0)
  FROM ledger_entries
  WHERE wallet_id = p_wallet_id;
$$;
