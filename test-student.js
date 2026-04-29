const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testStudent(identifier) {
  const isNumber = !isNaN(Number(identifier)) && /^\d+$/.test(identifier);
  
  const query = supabase
    .from('students')
    .select('*, classes(name), academic_sessions(name), wallets(id, balance)');

  let res;
  if (isNumber) {
    res = await query.eq('id', parseInt(identifier, 10)).single();
  } else {
    res = await query.eq('student_id', identifier).single();
  }
  
  console.log(`Querying ${identifier} (${isNumber ? 'id' : 'student_id'}):`, res.error || res.data);
}

async function main() {
  await testStudent('2');
  await testStudent('4');
  await testStudent('5');
}

main().catch(console.error);
