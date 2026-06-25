// Apply the missing webhook RPC functions to the Supabase database
// Run with: node apply-webhook-fix.js

const { createClient } = require('@supabase/supabase-js');
const fs   = require('fs');
const path = require('path');
require('dotenv').config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY  = process.env.SUPABASE_SERVICE_KEY;

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

async function main() {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('  APPLYING MISSING WEBHOOK FUNCTIONS');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  // ── 1. Create mark_payment_as_paid ──────────────────────────────────────
  console.log('1. Creating mark_payment_as_paid...');
  const { error: e1 } = await supabase.rpc('mark_payment_as_paid', {
    p_source_id: '__test__',
    p_payment_id: '__test__',
  });
  // If it returns "function not found", we need to create it via SQL
  if (e1 && e1.message.includes('could not find')) {
    console.log('   ⚠️  Function does not exist — needs to be created via SQL Editor');
  } else if (e1) {
    console.log('   Function exists but returned:', e1.message);
  } else {
    console.log('   ✅ Function already exists');
  }

  // ── 2. Create mark_user_as_paid ─────────────────────────────────────────
  console.log('2. Checking mark_user_as_paid...');
  const { error: e2 } = await supabase.rpc('mark_user_as_paid', {
    p_user_id: '00000000-0000-0000-0000-000000000000',
  });
  if (e2 && e2.message.includes('could not find')) {
    console.log('   ⚠️  Function does not exist — needs to be created via SQL Editor');
  } else if (e2) {
    console.log('   Function exists but returned:', e2.message);
  } else {
    console.log('   ✅ Function already exists');
  }

  // ── 3. Check get_user_mobile ────────────────────────────────────────────
  console.log('3. Checking get_user_mobile...');
  const { error: e3 } = await supabase.rpc('get_user_mobile', {
    p_user_id: '00000000-0000-0000-0000-000000000000',
  });
  if (e3 && e3.message.includes('could not find')) {
    console.log('   ⚠️  Function does not exist — needs to be created via SQL Editor');
  } else if (e3) {
    console.log('   Function exists but returned:', e3.message);
  } else {
    console.log('   ✅ Function already exists');
  }

  // ── 4. Check get_user_status_mobile ─────────────────────────────────────
  console.log('4. Checking get_user_status_mobile...');
  const { error: e4 } = await supabase.rpc('get_user_status_mobile', {
    p_user_id: '00000000-0000-0000-0000-000000000000',
  });
  if (e4 && e4.message.includes('could not find')) {
    console.log('   ⚠️  Function does not exist — needs to be created via SQL Editor');
  } else if (e4) {
    console.log('   Function exists but returned:', e4.message);
  } else {
    console.log('   ✅ Function already exists');
  }

  console.log('\n═══════════════════════════════════════════════════════════════════');
  console.log('  CHECKING RESULTS');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  const missingFunctions = [];
  if (e1?.message?.includes('could not find')) missingFunctions.push('mark_payment_as_paid');
  if (e2?.message?.includes('could not find')) missingFunctions.push('mark_user_as_paid');
  if (e3?.message?.includes('could not find')) missingFunctions.push('get_user_mobile');
  if (e4?.message?.includes('could not find')) missingFunctions.push('get_user_status_mobile');

  if (missingFunctions.length > 0) {
    console.log('  ❌ MISSING FUNCTIONS:', missingFunctions.join(', '));
    console.log('\n  You need to run the SQL in this file in the Supabase SQL Editor:');
    console.log('  supabase/migrations/007_payment_webhook_functions.sql');
    console.log('\n  Steps:');
    console.log('  1. Go to https://supabase.com/dashboard → SQL Editor');
    console.log('  2. Copy the contents of 007_payment_webhook_functions.sql');
    console.log('  3. Paste and click "Run"');

    // Print the SQL for easy copying
    try {
      const sqlPath = path.join(__dirname, 'supabase', 'migrations', '007_payment_webhook_functions.sql');
      const sql = fs.readFileSync(sqlPath, 'utf8');
      console.log('\n  ═══ SQL TO RUN ═══\n');
      console.log(sql);
    } catch {}
  } else {
    console.log('  ✅ All functions exist!');
    console.log('\n  Now you need to:');
    console.log('  1. Redeploy Edge Functions (the webhook was updated with better error logging)');
    console.log('  2. Fix the existing stuck payment records');
  }
}

main().catch(console.error);
