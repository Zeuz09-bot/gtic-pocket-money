const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://qjzsotoehrsxeyrhhnpt.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqenNvdG9laHJzeGV5cmhobnB0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzczOTIxNywiZXhwIjoyMDg5MzE1MjE3fQ.JQrzPd5YrvjHy8JPX3BC_3a89WXS2kZHEQqMFle75SU';

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

async function main() {
  const email = 'admin@gtic.com';
  
  console.log(`Checking if ${email} exists...`);
  const { data: usersData, error: listError } = await supabase.auth.admin.listUsers();
  
  if (listError) {
      console.error('Error listing users:', listError.message);
      process.exit(1);
  }

  let user = usersData.users.find(u => u.email === email);
  
  if (user) {
      console.log(`User ${email} found with ID: ${user.id}`);
      console.log(`Updating role to manager...`);
      const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
          user_metadata: { first_name: 'System', last_name: 'Admin', role: 'bursar' }
      });
      if (updateError) {
          console.error('Error updating user:', updateError.message);
      } else {
          console.log(`Successfully assigned manager role to ${email}`);
      }
  } else {
      console.log(`User not found. Creating ${email}...`);
      const { data, error } = await supabase.auth.admin.createUser({
        email: email,
        password: 'Abbah12457801.',
        email_confirm: true,
        user_metadata: {
          first_name: 'System',
          last_name: 'Admin',
          role: 'bursar'
        }
      });
      if (error) {
          console.error('Error creating user:', error.message);
      } else {
          console.log(`Successfully created and assigned manager role to ${data.user.email}`);
      }
  }
  process.exit(0);
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
