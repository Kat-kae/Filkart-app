const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY  = process.env.SUPABASE_SERVICE_KEY;

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

async function main() {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('  PAYMENT DIAGNOSTIC REPORT');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  // 1. Find the two users
  const { data: users, error: usersErr } = await supabase
    .from('users')
    .select('*')
    .in('email', ['jonnaabragon1078@gmail.com', 'juvyjeck007@gmail.com']);

  if (usersErr) { console.error('Error:', usersErr.message); return; }

  for (const u of users) {
    console.log(`\n── USER: ${u.full_name} (${u.email}) ──`);
    console.log(`   ID:          ${u.id}`);
    console.log(`   Status:      ${u.status}`);
    console.log(`   Plan:        ${u.plan_id} | ₱${u.plan_amount}`);
    console.log(`   Referred By: ${u.referred_by}`);
    console.log(`   OTP Verified:${u.otp_verified}`);
    console.log(`   Created:     ${u.created_at}`);
    console.log(`   Updated:     ${u.updated_at}`);

    // 2. Check payments for this user
    const { data: payments, error: payErr } = await supabase
      .from('payments')
      .select('*')
      .eq('user_id', u.id)
      .order('created_at', { ascending: true });

    if (payErr) {
      console.log(`   PAYMENTS ERROR: ${payErr.message}`);
    } else if (!payments || payments.length === 0) {
      console.log(`   ⚠️  NO PAYMENT RECORDS FOUND IN DATABASE`);
    } else {
      console.log(`\n   PAYMENT RECORDS (${payments.length}):`);
      payments.forEach((p, i) => {
        console.log(`   ${i + 1}. ID:         ${p.id}`);
        console.log(`      Source ID:  ${p.paymongo_source_id || '(none)'}`);
        console.log(`      Payment ID: ${p.paymongo_payment_id || '(none)'}`);
        console.log(`      Amount:     ₱${p.amount}`);
        console.log(`      Plan:       ${p.plan_id}`);
        console.log(`      Status:     ${p.status}`);
        console.log(`      Created:    ${p.created_at}`);
        console.log(`      Updated:    ${p.updated_at}`);
      });
    }

    // 3. Check wallet
    const { data: wallet } = await supabase
      .from('wallets')
      .select('*')
      .eq('user_id', u.id)
      .single();

    if (wallet) {
      console.log(`\n   WALLET:`);
      console.log(`      Share & Earn: ₱${wallet.share_earn_balance ?? wallet.share_earn ?? 0}`);
      console.log(`      Unilevel:     ₱${wallet.unilevel_balance ?? 0}`);
    }

    // 4. Check network node placement
    const { data: node } = await supabase
      .from('network_nodes')
      .select('*')
      .eq('user_id', u.id)
      .single();

    if (node) {
      console.log(`\n   NETWORK NODE:`);
      console.log(`      Position:    ${node.position}`);
      console.log(`      Level:       ${node.level}`);
      console.log(`      Filled At:   ${node.filled_at}`);
    } else {
      console.log(`\n   ⚠️  NOT PLACED IN NETWORK`);
    }

    // 5. Check wallet transactions
    const { data: txns } = await supabase
      .from('wallet_transactions')
      .select('*')
      .eq('user_id', u.id)
      .order('created_at', { ascending: false })
      .limit(10);

    if (txns && txns.length > 0) {
      console.log(`\n   WALLET TRANSACTIONS:`);
      txns.forEach((t, i) => {
        console.log(`   ${i+1}. ${t.transaction_type} | ₱${t.amount} | ${t.source_label} | ${t.status} | ${t.created_at}`);
      });
    }
  }

  // 6. Check ALL payments in the system
  const { data: allPayments } = await supabase
    .from('payments')
    .select('*')
    .order('created_at', { ascending: true });

  console.log('\n\n═══════════════════════════════════════════════════════════════════');
  console.log(`  ALL PAYMENT RECORDS IN SYSTEM (${allPayments?.length ?? 0} total)`);
  console.log('═══════════════════════════════════════════════════════════════════');
  if (allPayments && allPayments.length > 0) {
    allPayments.forEach((p, i) => {
      console.log(`\n  ${i+1}. User ID:    ${p.user_id}`);
      console.log(`     Source ID:  ${p.paymongo_source_id || '(none)'}`);
      console.log(`     Payment ID: ${p.paymongo_payment_id || '(none)'}`);
      console.log(`     Amount:     ₱${p.amount}`);
      console.log(`     Status:     ${p.status}`);
      console.log(`     Created:    ${p.created_at}`);
    });
  } else {
    console.log('  (no payment records found)');
  }

  console.log('\n═══════════════════════════════════════════════════════════════════\n');
}

main().catch(console.error);
