// Fix all stuck payment records in the database
// This updates payments that should be 'paid' but are stuck at 'pending'
// because the webhook's sourceId extraction bug prevented mark_payment_as_paid
// from finding the correct payment record.

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

async function main() {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('  FIXING STUCK PAYMENT RECORDS');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  // 1. Find all Active users with pending payments
  const { data: users } = await supabase
    .from('users')
    .select('id, email, full_name, status')
    .eq('status', 'Active');

  for (const user of users) {
    const { data: payments } = await supabase
      .from('payments')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(1);

    if (!payments || payments.length === 0) continue;

    const payment = payments[0];
    console.log(`  Fixing: ${user.full_name} (${user.email})`);
    console.log(`    Payment ₱${payment.amount} — Source: ${payment.paymongo_source_id}`);

    // Update the payment record to 'paid'
    const { error } = await supabase
      .from('payments')
      .update({
        status: 'paid',
        updated_at: new Date().toISOString(),
      })
      .eq('id', payment.id);

    if (error) {
      console.log(`    ❌ Error: ${error.message}`);
    } else {
      console.log(`    ✅ Payment marked as paid`);
    }
  }

  // 2. Verify the fix
  console.log('\n═══════════════════════════════════════════════════════════════════');
  console.log('  VERIFICATION — All payment records after fix:');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  const { data: allPayments } = await supabase
    .from('payments')
    .select('user_id, paymongo_source_id, status, amount')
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
    const icon = p.status === 'paid' ? '✅' : '❌';
    console.log(`  ${icon} ₱${p.amount} | ${p.status.padEnd(7)} | ${u?.email ?? 'unknown'} (${u?.status})`);
  });

  console.log('\n═══════════════════════════════════════════════════════════════════\n');
}

main().catch(console.error);
