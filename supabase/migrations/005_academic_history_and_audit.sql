-- ============================================================
-- Migration 005 — Academic History & Audit Logs
-- ============================================================

-- ---- STUDENT CLASS HISTORY TABLE ----
CREATE TABLE student_class_history (
  id                BIGSERIAL PRIMARY KEY,
  student_id        BIGINT NOT NULL REFERENCES students(id),
  previous_class_id INT    NOT NULL REFERENCES classes(id),
  new_class_id      INT    NOT NULL REFERENCES classes(id),
  session_id        INT    NOT NULL REFERENCES academic_sessions(id),
  performed_by      UUID   NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- AUDIT LOGS TABLE ----
CREATE TABLE audit_logs (
  id             BIGSERIAL PRIMARY KEY,
  user_id        UUID   NOT NULL,
  action         TEXT   NOT NULL,
  entity_table   TEXT   NOT NULL,
  entity_id      BIGINT NOT NULL,
  previous_value JSONB,
  new_value      JSONB  NOT NULL,
  ip_address     TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- IMMUTABILITY TRIGGER ON audit_logs ----
CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_financial_mutation();

-- ---- INDEXES ----
CREATE INDEX idx_audit_entity ON audit_logs(entity_table, entity_id, created_at);
CREATE INDEX idx_audit_user   ON audit_logs(user_id, created_at);
