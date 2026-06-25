const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

async function main() {
  const email = 'inapagamalumbay@gmail.com';
  const newPassword = '3418ippm';

  console.log(`\n🔑 Resetting password for: ${email}`);

  // 1. Get the user's Auth ID
  const { data: users, error: fetchErr } = await supabase.auth.admin.listUsers();
  if (fetchErr) {
    console.error('❌ Failed to fetch users:', fetchErr.message);
    return;
  }

  const user = users.users.find(u => u.email === email);
  if (!user) {
    console.log('❌ User not found in auth system.');
    return;
  }

  // 2. Update the user's password
  const { data, error } = await supabase.auth.admin.updateUserById(
    user.id,
    { password: newPassword }
  );

  if (error) {
    console.log(`❌ Failed to update password: ${error.message}`);
  } else {
    console.log(`✅ Password successfully changed to: ${newPassword}`);
    console.log(`   She can now log in using:`);
    console.log(`   Email:    ${email}`);
    console.log(`   Password: ${newPassword}`);
  }
  console.log('');
}

main().catch(console.error);
