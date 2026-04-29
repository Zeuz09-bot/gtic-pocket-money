const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://qjzsotoehrsxeyrhhnpt.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqenNvdG9laHJzeGV5cmhobnB0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzczOTIxNywiZXhwIjoyMDg5MzE1MjE3fQ.JQrzPd5YrvjHy8JPX3BC_3a89WXS2kZHEQqMFle75SU';

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

async function main() {
  console.log("1. Fetching all pending/rejected transactions globally...");
  const { data: badTxns, error: txErr } = await supabase
    .from('transactions')
    .select('id, status')
    .in('status', ['PENDING', 'REJECTED']);

  if (txErr) return console.error("Error fetching transactions:", txErr);
  
  if (!badTxns || badTxns.length === 0) {
    console.log("No bad transactions found.");
    return;
  }
  
  const badTxIds = badTxns.map(t => t.id);
  console.log(`Found ${badTxIds.length} PENDING/REJECTED transactions.`);
  
  console.log("2. Deleting any orphaned ledger entries linked to these transactions...");
  
  // We have to delete in chunks if it's too large, but for now we'll try in one go
  const { data: delLedger, error: dlErr } = await supabase
    .from('ledger_entries')
    .delete()
    .in('transaction_id', badTxIds);
    
  if (dlErr) {
    console.error("Error deleting ledgers:", dlErr);
  } else {
    console.log("Globally cleaned up orphaned ledger entries successfully.");
  }
}

main().catch(console.error);
