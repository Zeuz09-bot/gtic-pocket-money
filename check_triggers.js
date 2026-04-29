const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://qjzsotoehrsxeyrhhnpt.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqenNvdG9laHJzeGV5cmhobnB0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzczOTIxNywiZXhwIjoyMDg5MzE1MjE3fQ.JQrzPd5YrvjHy8JPX3BC_3a89WXS2kZHEQqMFle75SU';

async function main() {
  const sql = `
    SELECT tgname, proname, prosrc 
    FROM pg_trigger 
    JOIN pg_class ON pg_trigger.tgrelid = pg_class.oid 
    JOIN pg_proc ON pg_trigger.tgfoid = pg_proc.oid 
    WHERE relname = 'transactions' AND tgname NOT LIKE 'RI_ConstraintTrigger%';
  `;

  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: 'POST',
    headers: {
      'apikey': SERVICE_ROLE_KEY,
      'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation',
    },
    body: JSON.stringify({ query: sql }),
  });

  if (!res.ok) {
    console.error("Failed to execute SQL via RPC:", await res.text());
  } else {
    const data = await res.json();
    console.log("Triggers on transactions table:", JSON.stringify(data, null, 2));
  }
}

main().catch(console.error);
