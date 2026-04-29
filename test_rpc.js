const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://qjzsotoehrsxeyrhhnpt.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqenNvdG9laHJzeGV5cmhobnB0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzczOTIxNywiZXhwIjoyMDg5MzE1MjE3fQ.JQrzPd5YrvjHy8JPX3BC_3a89WXS2kZHEQqMFle75SU';

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

async function main() {
  // Check transactions table columns
  const { data, error } = await supabase.rpc('approve_transaction', {
    p_transaction_id: 999999, // non-existent ID to test if function exists
    p_admin_id: 'd82da7f8-3162-4299-8ab1-2b027d74dbed'
  });
  console.log("RPC test result:", data);
  if (error) console.log("RPC error:", error.message);

  // Check balance function
  const { data: bal, error: balErr } = await supabase.rpc('get_wallet_balance', { p_wallet_id: 1 });
  console.log("Balance test result:", bal);
  if (balErr) console.log("Balance error:", balErr.message);
}

main().catch(console.error);
