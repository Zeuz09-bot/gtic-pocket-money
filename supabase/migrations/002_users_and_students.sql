-- ============================================================
-- Migration 002 — Students
-- ============================================================

-- ---- STUDENTS TABLE ----
CREATE TABLE students (
  id         BIGSERIAL PRIMARY KEY,
  student_id TEXT UNIQUE NOT NULL,
  first_name TEXT NOT NULL CHECK (char_length(first_name) <= 100),
  last_name  TEXT NOT NULL CHECK (char_length(last_name)  <= 100),
  class_id   INT  NOT NULL REFERENCES classes(id),
  session_id INT  NOT NULL REFERENCES academic_sessions(id),
  status     student_status NOT NULL DEFAULT 'active',
  notes      TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- AUTO-UPDATE updated_at TRIGGER ----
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

-- ---- INDEXES ----
CREATE INDEX idx_students_class_status ON students(class_id, status);
CREATE INDEX idx_students_session      ON students(session_id);
