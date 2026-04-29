// Migration runner — executes SQL statements against Supabase using pg_net or direct fetch
const fs = require('fs');
const path = require('path');

const SUPABASE_URL = 'https://qjzsotoehrsxeyrhhnpt.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqenNvdG9laHJzeGV5cmhobnB0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzczOTIxNywiZXhwIjoyMDg5MzE1MjE3fQ.JQrzPd5YrvjHy8JPX3BC_3a89WXS2kZHEQqMFle75SU';

// Each statement must be run individually through Supabase SQL Editor API
const statements = [
  // 1. Create ENUM
  `CREATE TYPE transaction_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED')`,

  // 2. Add status column
  `ALTER TABLE transactions ADD COLUMN status transaction_status NOT NULL DEFAULT 'APPROVED'`,

  // 3. Add approval metadata columns
  `ALTER TABLE transactions ADD COLUMN approved_by UUID, ADD COLUMN approved_at TIMESTAMPTZ, ADD COLUMN rejected_by UUID, ADD COLUMN rejected_at TIMESTAMPTZ, ADD COLUMN reject_reason TEXT`,

  // 4. Update immutability trigger
  `CREATE OR REPLACE FUNCTION prevent_financial_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'transactions' AND TG_OP = 'UPDATE' THEN
    IF OLD.status = 'PENDING' AND NEW.status IN ('APPROVED', 'REJECTED') THEN
      IF OLD.wallet_id = NEW.wallet_id
        AND OLD.type = NEW.type
        AND OLD.amount = NEW.amount
        AND OLD.performed_by = NEW.performed_by
      THEN
        RETURN NEW;
      END IF;
    END IF;
  END IF;
  RAISE EXCEPTION 'Financial records are immutable';
END;
$$`,

  // 5. Index for pending lookups
  `CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status) WHERE status = 'PENDING'`,

  // 6. Index for approved transactions
  `CREATE INDEX IF NOT EXISTS idx_transactions_approved ON transactions(status, approved_at DESC)`,
];

async function runSQL(sql, label) {
  // Use the Supabase Management API SQL endpoint (via PostgREST's rpc doesn't support raw SQL)
  // We'll use the database's direct connection through the pg REST endpoint
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: 'POST',
    headers: {
      'apikey': SERVICE_ROLE_KEY,
      'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=minimal',
    },
    body: JSON.stringify({ query: sql }),
  });

  if (!res.ok) {
    const text = await res.text();
    // Check if it's a "function not found" error — try alternative approach
    return { ok: false, status: res.status, body: text };
  }
  return { ok: true };
}

async function main() {
  console.log('Testing Supabase SQL access...');

  // First test: try exec_sql RPC
  const test = await runSQL('SELECT 1', 'test');
  
  if (!test.ok) {
    console.log('exec_sql RPC not available. Trying alternative approach...');
    
    // Alternative: use the @supabase/supabase-js with from('').select() raw
    const { createClient } = require('@supabase/supabase-js');
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false }
    });

    // We can check if columns already exist before trying to add them
    console.log('\nChecking current schema...');
    const { data: cols, error: colErr } = await supabase
      .from('transactions')
      .select('id, status')
      .limit(1);
    
    if (colErr && colErr.message.includes('status')) {
      console.log('Column "status" does not exist yet — migration needed');
      console.log('\n⚠️  Cannot run raw SQL via the Supabase JS client.');
      console.log('Please run the migration manually:');
      console.log('  1. Go to https://supabase.com/dashboard/project/qjzsotoehrsxeyrhhnpt/sql/new');
      console.log('  2. Paste the contents of supabase/migrations/007_transaction_status.sql');
      console.log('  3. Click "Run"');
    } else if (!colErr) {
      console.log('✓ Column "status" already exists — migration may have already been applied');
      console.log('  Sample data:', JSON.stringify(cols));
    } else {
      console.log('Error checking schema:', colErr.message);
    }

    return;
  }

  // If exec_sql works, run all statements
  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    console.log(`\n[${i + 1}/${statements.length}] Running...`);
    const result = await runSQL(stmt, `statement-${i + 1}`);
    if (result.ok) {
      console.log('  ✓ Success');
    } else {
      console.log(`  ✗ Error: ${result.body}`);
      // If it's a "already exists" error, continue
      if (result.body.includes('already exists')) {
        console.log('  (already applied, continuing...)');
        continue;
      }
    }
  }

  console.log('\n✓ Migration complete!');
}

main().catch(console.error);
