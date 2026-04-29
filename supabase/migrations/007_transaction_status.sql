-- ============================================================
-- Migration 007 — Transaction Status & Approval Workflow
-- ============================================================
-- Adds a PENDING/APPROVED/REJECTED status to transactions and
-- updates the immutability trigger to allow status transitions.
-- ============================================================

-- ---- 1. Create transaction_status ENUM (idempotent) ----
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'transaction_status') THEN
    CREATE TYPE transaction_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
  END IF;
END
$$;

-- ---- 2. Add status column to transactions (idempotent) ----
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions' AND column_name = 'status'
  ) THEN
    ALTER TABLE transactions
      ADD COLUMN status transaction_status NOT NULL DEFAULT 'APPROVED';
  END IF;
END
$$;

-- ---- 3. Add approved/rejected metadata (idempotent) ----
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions' AND column_name = 'approved_by'
  ) THEN
    ALTER TABLE transactions
      ADD COLUMN approved_by  UUID,
      ADD COLUMN approved_at  TIMESTAMPTZ,
      ADD COLUMN rejected_by  UUID,
      ADD COLUMN rejected_at  TIMESTAMPTZ,
      ADD COLUMN reject_reason TEXT;
  END IF;
END
$$;

-- ---- 4. Update immutability trigger ----
-- Allow ONLY status transitions from PENDING → APPROVED or PENDING → REJECTED.
-- All other mutations remain blocked.
CREATE OR REPLACE FUNCTION prevent_financial_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Allow status updates on transactions table only
  IF TG_TABLE_NAME = 'transactions' AND TG_OP = 'UPDATE' THEN
    -- Only allow if the old status was PENDING
    IF OLD.status = 'PENDING' AND NEW.status IN ('APPROVED', 'REJECTED') THEN
      -- Ensure no other financial fields were changed
      IF OLD.wallet_id     = NEW.wallet_id
        AND OLD.type       = NEW.type
        AND OLD.amount     = NEW.amount
        AND OLD.performed_by = NEW.performed_by
      THEN
        RETURN NEW;  -- Allow the status transition
      END IF;
    END IF;
  END IF;

  -- Block everything else (including DELETE)
  RAISE EXCEPTION 'Financial records are immutable';
END;
$$;

-- ---- 5. Index for pending transaction lookups (idempotent) ----
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE indexname = 'idx_transactions_status'
  ) THEN
    CREATE INDEX idx_transactions_status ON transactions(status) WHERE status = 'PENDING';
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE indexname = 'idx_transactions_approved'
  ) THEN
    CREATE INDEX idx_transactions_approved ON transactions(status, approved_at DESC);
  END IF;
END
$$;
