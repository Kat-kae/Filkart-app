const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, 
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrdGlpYndlZGhsY3Zja25td21xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3ODIxNjgsImV4cCI6MjA5MjM1ODE2OH0.dr_aZfnsAH2fgsmJdLW7CWSTuAqRFDtxNtH1Ud6Gg3o', {
  auth: { persistSession: false },
});

async function main() {
  const email = 'inapagamalumbay@gmail.com';
  const password = '3418ippm';

  console.log(`\n🔐 Testing login for: ${email}`);
  console.log(`   Password: ${password}\n`);

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    console.log(`❌ Login FAILED: ${error.message}`);
    console.log('   → This password is WRONG.');
  } else {
    console.log(`✅ Login SUCCESS!`);
    console.log(`   → This password is CORRECT.`);
    console.log(`   → User ID: ${data.user?.id}`);
    // Sign out immediately
    await supabase.auth.signOut();
  }
  console.log('');
}

main().catch(console.error);
