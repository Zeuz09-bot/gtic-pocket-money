-- ============================================================
-- Migration 001 — Core Enums & Reference Tables
-- ============================================================

-- ---- ENUM TYPES ----
CREATE TYPE user_role AS ENUM ('manager', 'accountant');
CREATE TYPE student_status AS ENUM ('active', 'graduated', 'archived');
CREATE TYPE transaction_type AS ENUM ('credit', 'debit', 'purchase', 'adjustment');
CREATE TYPE entry_type AS ENUM ('credit', 'debit');
CREATE TYPE item_status AS ENUM ('active', 'inactive');
CREATE TYPE class_name AS ENUM ('JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3');

-- ---- CLASSES TABLE ----
CREATE TABLE classes (
  id        SERIAL PRIMARY KEY,
  name      class_name UNIQUE NOT NULL,
  sort_order INTEGER    NOT NULL
);

-- Seed class levels
INSERT INTO classes (name, sort_order) VALUES
  ('JSS1', 1),
  ('JSS2', 2),
  ('JSS3', 3),
  ('SS1',  4),
  ('SS2',  5),
  ('SS3',  6);

-- ---- ACADEMIC SESSIONS TABLE ----
CREATE TABLE academic_sessions (
  id         SERIAL PRIMARY KEY,
  name       TEXT UNIQUE NOT NULL
               CHECK (name ~ '^\d{4}\/\d{4}$'),
  is_active  BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
