const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(supabaseUrl, supabaseKey);

async function main() {
  console.log('Fetching active session...');
  const { data: session } = await supabase
    .from('academic_sessions')
    .select('id')
    .eq('is_active', true)
    .single();

  if (!session) {
    console.error('No active session found.');
    return;
  }

  const sessionId = session.id;
  console.log(`Active Session ID: ${sessionId}`);

  console.log('Updating transactions where session_id IS NULL...');
  const { data, error } = await supabase
    .from('transactions')
    .update({ session_id: sessionId })
    .is('session_id', null)
    .select('id');

  if (error) {
    console.error('Error updating transactions:', error);
  } else {
    console.log(`Successfully backfilled ${data.length} transactions with session_id = ${sessionId}`);
  }
}

main().catch(console.error);
