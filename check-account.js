const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

async function main() {
  const EMAIL = 'inapagamalumbay@gmail.com';

  console.log(`\n🔍 Checking account: ${EMAIL}\n`);

  // 1. Check users table
  const { data: user, error } = await supabase
    .from('users')
    .select('id, full_name, username, email, mobile_number, status, plan_id, plan_amount, referral_code, referred_by, otp_verified, role, created_at')
    .eq('email', EMAIL)
    .maybeSingle();

  if (error) { console.error('DB error:', error.message); return; }
  if (!user) { console.log('❌ No user found with this email in the users table.'); return; }

  console.log('── USER PROFILE ──');
  console.log(`  Name:         ${user.full_name}`);
  console.log(`  Email:        ${user.email}`);
  console.log(`  Mobile:       ${user.mobile_number}`);
  console.log(`  Username:     ${user.username ?? '(none)'}`);
  console.log(`  Status:       ${user.status}`);
  console.log(`  Role:         ${user.role ?? '(none)'}`);
  console.log(`  Plan:         ${user.plan_id ?? '-'} | ₱${user.plan_amount ?? 0}`);
  console.log(`  OTP Verified: ${user.otp_verified ?? false}`);
  console.log(`  Referral Code:${user.referral_code}`);
  console.log(`  Referred By:  ${user.referred_by ?? '(none)'}`);
  console.log(`  Created:      ${user.created_at}`);

  // 2. Check if referred_by user exists
  if (user.referred_by) {
    const { data: referrer } = await supabase
      .from('users')
      .select('full_name, referral_code, email')
      .eq('id', user.referred_by)
      .maybeSingle();
    if (referrer) {
      console.log(`  Referrer:     ${referrer.full_name} (${referrer.email})`);
    }
  }

  // 3. Check Supabase Auth record
  const { data: authData, error: authErr } = await supabase.auth.admin.getUserById(user.id);
  if (authErr) {
    console.log(`\n⚠️  Auth lookup error: ${authErr.message}`);
  } else if (authData?.user) {
    const au = authData.user;
    console.log('\n── AUTH RECORD ──');
    console.log(`  Auth ID:         ${au.id}`);
    console.log(`  Auth Email:      ${au.email}`);
    console.log(`  Email Confirmed: ${au.email_confirmed_at ? 'YES (' + au.email_confirmed_at + ')' : 'NO'}`);
    console.log(`  Last Sign In:    ${au.last_sign_in_at ?? 'NEVER'}`);
    console.log(`  Created:         ${au.created_at}`);
    console.log(`  Banned:          ${au.banned_until ? 'YES until ' + au.banned_until : 'NO'}`);
  } else {
    console.log('\n❌ No auth record found — user may have been deleted from auth.');
  }

  // 4. Check payments table
  const { data: payments } = await supabase
    .from('payments')
    .select('id, status, amount, plan_id, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  console.log(`\n── PAYMENTS (${(payments || []).length}) ──`);
  if (!payments || payments.length === 0) {
    console.log('  (no payment records)');
  } else {
    payments.forEach((p, i) => {
      console.log(`  ${i+1}. Status: ${p.status} | ₱${p.amount} | Plan: ${p.plan_id} | ${p.created_at}`);
    });
  }

  // 5. Check network_nodes
  const { data: node } = await supabase
    .from('network_nodes')
    .select('id, position, level, level_position, filled_at')
    .eq('user_id', user.id)
    .maybeSingle();

  console.log('\n── NETWORK PLACEMENT ──');
  if (node) {
    console.log(`  Position:       ${node.position}`);
    console.log(`  Level:          ${node.level}`);
    console.log(`  Level Position: ${node.level_position}`);
    console.log(`  Filled At:      ${node.filled_at}`);
  } else {
    console.log('  ❌ NOT placed in the network tree');
  }

  // 6. Diagnosis
  console.log('\n══════════════════════════════════════');
  console.log('  📋 DIAGNOSIS');
  console.log('══════════════════════════════════════');

  if (user.status === 'Active' && user.otp_verified) {
    console.log('  ✅ Account is fully active. Login should work fine.');
    console.log('  → If user can\'t login, it\'s likely a WRONG PASSWORD issue.');
    console.log('  → You can reset their password via Supabase Auth dashboard.');
  } else if (user.status === 'PAID') {
    console.log('  ⚠️  Status is PAID but not Active (OTP not verified).');
    console.log('  → User will be sent to OTP screen after login.');
    console.log('  → They need to complete OTP verification first.');
  } else if (user.status === 'Pending') {
    console.log('  ❌ Status is still Pending — payment not recorded.');
    console.log('  → If they actually paid, the webhook may have failed.');
    console.log('  → User will be sent to Membership screen after login.');
    console.log('  → Fix: manually update status to Active.');
  } else {
    console.log(`  ❓ Unknown status: "${user.status}"`);
  }

  console.log('');
}

main().catch(console.error);
