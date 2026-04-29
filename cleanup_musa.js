const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://qjzsotoehrsxeyrhhnpt.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqenNvdG9laHJzeGV5cmhobnB0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzczOTIxNywiZXhwIjoyMDg5MzE1MjE3fQ.JQrzPd5YrvjHy8JPX3BC_3a89WXS2kZHEQqMFle75SU';

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

async function main() {
  const walletId = 8; // MUSA JACOB's wallet ID from the previous run

  console.log("1. Fetching pending/rejected transactions for wallet 8...");
  const { data: badTxns, error: txErr } = await supabase
    .from('transactions')
    .select('id, status, type, amount')
    .eq('wallet_id', walletId)
    .in('status', ['PENDING', 'REJECTED']);

  if (txErr) return console.error(txErr);
  console.log("Bad Transactions:", badTxns);

  if (badTxns && badTxns.length > 0) {
    const badTxIds = badTxns.map(t => t.id);
    console.log("2. Deleting orphaned ledger entries for these transactions...");
    const { data: delLedger, error: dlErr } = await supabase
      .from('ledger_entries')
      .delete()
      .in('transaction_id', badTxIds);
      
    if (dlErr) console.error("Error deleting ledgers:", dlErr);
    else console.log("Deleted orphaned ledger entries successfully.");
  }

  console.log("3. Verifying balance from get_wallet_balance RPC...");
  const { data: balance, error: bErr } = await supabase.rpc('get_wallet_balance', { p_wallet_id: walletId });
  console.log("Current Balance:", balance, bErr);

  console.log("4. Fetching wallets table to check for 'balance' column...");
  const { data: wallet, error: wErr } = await supabase.from('wallets').select('*').eq('id', walletId).single();
  console.log("Wallet record:", wallet);
  
  if (wallet && wallet.balance !== undefined) {
    console.log("Wallet has a hardcoded balance column. Updating it to match the RPC balance...");
    const { error: wUpdateErr } = await supabase.from('wallets').update({ balance: balance || 0 }).eq('id', walletId);
    if (wUpdateErr) console.error("Error updating wallet balance:", wUpdateErr);
    else console.log("Wallet balance updated to", balance);
  }
}

main().catch(console.error);
