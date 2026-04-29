-- ============================================================
-- Migration 013 — Role Architecture Fix
-- ============================================================
-- This migration updates the role system to have exactly two roles:
-- - staff (also called Manager in UI)
-- - admin (also called Bursar in UI)

-- Step 1: Create new enum type with only staff and admin
CREATE TYPE user_role_new AS ENUM ('staff', 'admin');

-- Step 2: Drop the old enum type
DROP TYPE IF EXISTS user_role CASCADE;

-- Step 3: Rename the new enum to the standard name
ALTER TYPE user_role_new RENAME TO user_role;
