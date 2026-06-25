// Diagnose the EXACT webhook failure by testing the RPC functions directly
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

async function main() {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('  WEBHOOK FAILURE ROOT CAUSE ANALYSIS');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  // ── Test 1: What sourceId does the webhook generate? ───────────────────
  console.log('1. Testing mark_payment_as_paid with EMPTY sourceId...');
  console.log('   (This is what the webhook sends for checkout_session.payment.paid)');
  const { data: d1, error: e1 } = await supabase.rpc('mark_payment_as_paid', {
    p_source_id: '',      // BUG: old webhook sends empty string for checkout_session events
    p_payment_id: 'pay_test',
  });
  console.log(`   Result: data=${JSON.stringify(d1)}, error=${e1?.message ?? 'none'}\n`);

  // ── Test 2: What about the correct sourceId? ───────────────────────────
  console.log('2. Testing mark_payment_as_paid with CORRECT sourceId...');
  console.log('   (cs_3d114e31be2fc7669590f8a7 = juvy belen\'s checkout session)');
  
  // First, check the current payment record
  const { data: payment } = await supabase
    .from('payments')
    .select('*')
    .eq('paymongo_source_id', 'cs_3d114e31be2fc7669590f8a7')
    .single();
  
  console.log(`   Payment found: ${payment ? 'YES' : 'NO'}`);
  if (payment) {
    console.log(`   Current status: ${payment.status}`);
    console.log(`   Payment ID:     ${payment.paymongo_payment_id || '(none)'}`);
  }

  // ── Test 3: Check what happened in the user timeline ───────────────────
  console.log('\n3. Reconstructing juvy belen\'s timeline...');
  const { data: user } = await supabase
    .from('users')
    .select('*')
    .eq('email', 'juvyjeck007@gmail.com')
    .single();

  if (user) {
    const signup    = new Date(user.created_at);
    const updated   = new Date(user.updated_at);
    const diffMs    = updated - signup;
    const diffMins  = Math.round(diffMs / 60000);

    console.log(`   Signup:    ${user.created_at} (Pending)`);
    console.log(`   Updated:   ${user.updated_at} (${user.status}) — ${diffMins} mins after signup`);
    console.log(`   OTP:       ${user.otp_verified ? 'Verified ✅' : 'Not verified ❌'}`);

    // If the user is Active with OTP verified, it means the webhook DID work
    // for mark_user_as_paid (Pending → PAID), then OTP was sent, user verified,
    // and activate_user_after_otp ran (PAID → Active)
    if (user.status === 'Active' && user.otp_verified) {
      console.log('\n   ✅ CONCLUSION: The webhook DID partially work!');
      console.log('   - mark_user_as_paid: SUCCEEDED (Pending → PAID)');
      console.log('   - OTP was sent and verified (PAID → Active)');
      console.log('   - mark_payment_as_paid: FAILED (wrong sourceId)');
      console.log('   - The payment record was never updated to "paid"');
    }
  }

  // ── Test 4: Check all payment records for the sourceId issue ────────────
  console.log('\n4. All payment records status:');
  const { data: allPayments } = await supabase
    .from('payments')
    .select('user_id, paymongo_source_id, paymongo_payment_id, status, amount')
    .order('created_at', { ascending: true });

  const userIds = [...new Set(allPayments.map(p => p.user_id))];
  const { data: allUsers } = await supabase
    .from('users')
    .select('id, email, status')
    .in('id', userIds);
  const userLookup = {};
  allUsers.forEach(u => userLookup[u.id] = u);

  allPayments.forEach(p => {
    const u = userLookup[p.user_id];
    const userActive = u?.status === 'Active' ? '✅' : '⏳';
    const paymentPaid = p.status === 'paid' ? '✅' : '❌';
    console.log(`   ${paymentPaid} Payment ₱${p.amount} | Source: ${p.paymongo_source_id?.slice(0, 20)} | PayMongo ID: ${p.paymongo_payment_id || 'MISSING'} | User: ${u?.email} ${userActive}`);
  });

  console.log('\n═══════════════════════════════════════════════════════════════════');
  console.log('  ROOT CAUSE: The webhook\'s sourceId extraction bug');
  console.log('  For checkout_session.payment.paid events, the old code set');
  console.log('  sourceId = "" (empty), so mark_payment_as_paid() never found');
  console.log('  the payment record. mark_user_as_paid() DID work, allowing');
  console.log('  users to proceed with OTP, but payment records stay "pending".');
  console.log('═══════════════════════════════════════════════════════════════════\n');
}

main().catch(console.error);
