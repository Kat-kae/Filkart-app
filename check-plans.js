const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

async function main() {
  const { data: users } = await supabase
    .from('users')
    .select('id, full_name, email, plan_id, plan_amount, status, otp_verified, role, plan_expires_at, created_at')
    .order('created_at', { ascending: true });

  console.log(`\n📊 ALL USERS PLAN BREAKDOWN\n`);
  console.log(`Total users: ${users.length}\n`);

  const partners = users.filter(u => u.plan_id === 'partner');
  const affiliates = users.filter(u => u.plan_id === 'affiliate');
  const other = users.filter(u => u.plan_id !== 'partner' && u.plan_id !== 'affiliate');

  console.log(`═══ KART PARTNER MEMBERS (plan_id = 'partner') ═══`);
  console.log(`Count: ${partners.length}\n`);
  partners.forEach((u, i) => {
    console.log(`  ${i+1}. ${u.full_name}`);
    console.log(`     Email:      ${u.email}`);
    console.log(`     Plan:       ${u.plan_id} | ₱${u.plan_amount}`);
    console.log(`     Status:     ${u.status}`);
    console.log(`     OTP:        ${u.otp_verified}`);
    console.log(`     Expires:    ${u.plan_expires_at || '(not set)'}`);
    console.log(`     Created:    ${u.created_at}\n`);
  });

  console.log(`═══ AFFILIATE MEMBERS (plan_id = 'affiliate') ═══`);
  console.log(`Count: ${affiliates.length}\n`);
  affiliates.forEach((u, i) => {
    console.log(`  ${i+1}. ${u.full_name}`);
    console.log(`     Email:      ${u.email}`);
    console.log(`     Plan:       ${u.plan_id} | ₱${u.plan_amount}`);
    console.log(`     Status:     ${u.status}`);
    console.log(`     OTP:        ${u.otp_verified}`);
    console.log(`     Expires:    ${u.plan_expires_at || '(not set)'}`);
    console.log(`     Created:    ${u.created_at}\n`);
  });

  if (other.length) {
    console.log(`═══ OTHER / UNKNOWN PLAN ═══`);
    console.log(`Count: ${other.length}\n`);
    other.forEach((u, i) => {
      console.log(`  ${i+1}. ${u.full_name} — plan_id: "${u.plan_id}" | status: ${u.status}`);
    });
  }
}

main().catch(console.error);
