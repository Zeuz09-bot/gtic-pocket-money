const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://qjzsotoehrsxeyrhhnpt.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqenNvdG9laHJzeGV5cmhobnB0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzczOTIxNywiZXhwIjoyMDg5MzE1MjE3fQ.JQrzPd5YrvjHy8JPX3BC_3a89WXS2kZHEQqMFle75SU';

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

async function main() {
  console.log("Fetching MUSA JACOB's data...");
  const { data: students, error: sErr } = await supabase
    .from('students')
    .select('id, first_name, last_name, wallets(id, is_frozen)')
    .eq('first_name', 'MUSA')
    .eq('last_name', 'JACOB');
    
  if (sErr) console.error("Error fetching student:", sErr);
  console.log("Students:", JSON.stringify(students, null, 2));
  
  if (students && students.length > 0 && students[0].wallets && students[0].wallets.length > 0) {
    const walletId = students[0].wallets[0].id;
    console.log(`\nFetching ledger entries for wallet ${walletId}...`);
    const { data: ledgers, error: lErr } = await supabase
      .from('ledger_entries')
      .select('*, transactions(id, status)')
      .eq('wallet_id', walletId);
      
    if (lErr) console.error("Error fetching ledgers:", lErr);
    console.log("Ledgers:", JSON.stringify(ledgers, null, 2));
    
    const { data: txns } = await supabase
      .from('transactions')
      .select('id, status, amount, type')
      .eq('wallet_id', walletId);
    console.log("\nTransactions:", JSON.stringify(txns, null, 2));

    console.log("\nTrying to fetch balance from wallets table just in case...");
    const { data: wallets, error: wErr } = await supabase.from('wallets').select('*').eq('id', walletId);
    console.log("Wallets:", JSON.stringify(wallets, null, 2));

    console.log("\nCalling get_wallet_balance...");
    const { data: balance, error: bErr } = await supabase.rpc('get_wallet_balance', { p_wallet_id: walletId });
    console.log("Balance from RPC:", balance, bErr);
  }
}

main().catch(console.error);
