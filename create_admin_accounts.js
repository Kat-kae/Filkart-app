const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env' });

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://hktiibwedhlcvcknmwmq.supabase.co';
const SERVICE_ROLE_KEY = process.env.SERVICE_ROLE_KEY || 'YOUR_SERVICE_ROLE_KEY_HERE';

if (SERVICE_ROLE_KEY === 'YOUR_SERVICE_ROLE_KEY_HERE') {
  console.error("Please provide the SERVICE_ROLE_KEY in .env or script.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function createAdminUser(email, password, role, fullName) {
  console.log(`Creating ${role} account: ${email}...`);
  
  // 1. Create the auth user
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email: email,
    password: password,
    email_confirm: true
  });

  if (authError) {
    if (authError.message.includes('already registered')) {
        console.log(`User ${email} already exists in auth. Fetching user ID...`);
        // If they exist, we just need to update their role
        const { data: { users } } = await supabase.auth.admin.listUsers();
        const existingUser = users.find(u => u.email === email);
        if (existingUser) {
           await updateUserRole(existingUser.id, role, fullName, email);
        }
        return;
    }
    console.error(`❌ Error creating auth user for ${email}:`, authError.message);
    return;
  }

  const userId = authData.user.id;
  await updateUserRole(userId, role, fullName, email);
}

async function updateUserRole(userId, role, fullName, email) {
  console.log(`Assigning role '${role}' to user ID ${userId}...`);
  
  // 2. Insert or update the public.users record
  const { error: dbError } = await supabase.from('users').upsert({
    id: userId,
    email: email,
    full_name: fullName,
    mobile_number: `000000000_${role}`, // placeholder to satisfy unique constraint if missing
    status: 'Active',
    role: role
  }, { onConflict: 'id' });

  if (dbError) {
    console.error(`❌ Error updating public.users for ${email}:`, dbError.message);
  } else {
    console.log(`✅ Successfully created/updated ${role} account!`);
  }
}

async function run() {
  await createAdminUser('admin@filkart.ph', 'filkart2026admin', 'admin', 'FilKart Administrator');
  await createAdminUser('creative@filkart.ph', 'filkart2026creative', 'creative', 'FilKart Creative Studio');
  console.log('Done.');
}

run();
