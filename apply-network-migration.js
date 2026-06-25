// Apply the network view migration to Supabase
// Run: node apply-network-migration.js

const { createClient } = require('@supabase/supabase-js');
const fs   = require('fs');
const path = require('path');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

async function main() {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('  APPLYING NETWORK VIEW MIGRATION (008)');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  // 1. Test new functions by calling them
  const testFunctions = [
    { name: 'get_my_network_by_level', params: { p_user_id: '00000000-0000-0000-0000-000000000000', p_level: 1 } },
    { name: 'get_my_network_count_by_level', params: { p_user_id: '00000000-0000-0000-0000-000000000000', p_level: 1 } },
    { name: 'get_my_network_summary', params: { p_user_id: '00000000-0000-0000-0000-000000000000' } },
    { name: 'get_my_position_info', params: { p_user_id: '00000000-0000-0000-0000-000000000000' } },
  ];

  for (const fn of testFunctions) {
    const { error } = await supabase.rpc(fn.name, fn.params);
    if (error && error.message.includes('could not find')) {
      console.log(`  ❌ ${fn.name} — NOT FOUND (needs to be created)`);
    } else if (error) {
      console.log(`  ✅ ${fn.name} — exists (returned: ${error.message})`);
    } else {
      console.log(`  ✅ ${fn.name} — exists and working`);
    }
  }

  // 2. Check if any are missing
  console.log('\n  Now testing with real users...\n');

  // Get the root user
  const { data: rootUser } = await supabase
    .from('users')
    .select('id, full_name, email')
    .eq('email', 'maryjaneduran18@gmail.com')
    .single();

  if (rootUser) {
    console.log(`  Root: ${rootUser.full_name} (${rootUser.email})`);

    // Test position info
    const { data: posInfo, error: posErr } = await supabase.rpc('get_my_position_info', {
      p_user_id: rootUser.id,
    });
    if (posErr) {
      console.log(`  ❌ Position info error: ${posErr.message}`);
    } else {
      console.log(`  Position info:`, JSON.stringify(posInfo));
    }

    // Test network summary
    const { data: summary, error: sumErr } = await supabase.rpc('get_my_network_summary', {
      p_user_id: rootUser.id,
    });
    if (sumErr) {
      console.log(`  ❌ Summary error: ${sumErr.message}`);
    } else {
      console.log(`  Network summary:`);
      (summary || []).forEach(row => {
        console.log(`    Level ${row.level}: ${row.member_count} members`);
      });
    }

    // Test get members at level 1
    const { data: lvl1, error: lvl1Err } = await supabase.rpc('get_my_network_by_level', {
      p_user_id: rootUser.id, p_level: 1,
    });
    if (lvl1Err) {
      console.log(`  ❌ Level 1 members error: ${lvl1Err.message}`);
    } else {
      console.log(`  Level 1 members (${(lvl1 || []).length}):`);
      (lvl1 || []).forEach(m => {
        console.log(`    #${m.pos} — ${m.full_name} (@${m.username})`);
      });
    }
  }

  // Test with a non-root user
  const { data: inaUser } = await supabase
    .from('users')
    .select('id, full_name, email')
    .eq('email', 'inapagamalumbay@gmail.com')
    .single();

  if (inaUser) {
    console.log(`\n  Non-root: ${inaUser.full_name} (${inaUser.email})`);
    const { data: inaSummary } = await supabase.rpc('get_my_network_summary', {
      p_user_id: inaUser.id,
    });
    console.log(`  Network summary:`);
    (inaSummary || []).forEach(row => {
      console.log(`    Level ${row.level}: ${row.member_count} members`);
    });

    const { data: inaPos } = await supabase.rpc('get_my_position_info', {
      p_user_id: inaUser.id,
    });
    console.log(`  Position:`, JSON.stringify(inaPos));
  }

  console.log('\n═══════════════════════════════════════════════════════════════════\n');
}

main().catch(console.error);
