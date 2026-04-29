const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://qjzsotoehrsxeyrhhnpt.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqenNvdG9laHJzeGV5cmhobnB0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzczOTIxNywiZXhwIjoyMDg5MzE1MjE3fQ.JQrzPd5YrvjHy8JPX3BC_3a89WXS2kZHEQqMFle75SU';

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

async function main() {
  console.log('Attempting to create admin user...');
  const { data, error } = await supabase.auth.admin.createUser({
    email: 'admin@gtic.com',
    password: 'Abbah12457801.',
    email_confirm: true,
    user_metadata: {
      first_name: 'System',
      last_name: 'Admin',
      role: 'manager' // Give administrative rights
    }
  });

  if (error) {
    if (error.message.includes('already registered')) {
        console.log('User already exists, updating metadata...');
        const { data: usersData } = await supabase.auth.admin.listUsers();
        const existingUser = usersData.users.find(u => u.email === 'admin@gtic.com');
        if (existingUser) {
            const { error: updateError } = await supabase.auth.admin.updateUserById(
                existingUser.id,
                { user_metadata: { first_name: 'System', last_name: 'Admin', role: 'manager' } }
            );
            if (updateError) console.error('Error updating:', updateError.message);
            else console.log('Successfully updated existing user to manager role.');
        }
    } else {
        console.error('Error creating user:', error.message);
    }
  } else {
    console.log('User created successfully:', data.user.email);
    console.log('User ID:', data.user.id);
  }
  process.exit(0);
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
