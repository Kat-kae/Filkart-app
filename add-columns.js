const { createClient } = require('@supabase/supabase-js');
const sb = createClient(
  'https://hktiibwedhlcvcknmwmq.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrdGlpYndlZGhsY3Zja25td21xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3ODIxNjgsImV4cCI6MjA5MjM1ODE2OH0.dr_aZfnsAH2fgsmJdLW7CWSTuAqRFDtxNtH1Ud6Gg3o'
);

async function migrate() {
  // Test: try to read a product and check if origin column exists
  const { data, error } = await sb.from('products').select('origin').limit(1);
  if (error && error.message.includes('origin')) {
    console.log('origin column does not exist yet on products - need to add via Supabase dashboard SQL editor');
  } else {
    console.log('products.origin column exists or table accessible:', data ? 'OK' : error?.message);
  }

  const { data: d2, error: e2 } = await sb.from('products').select('variant_prices').limit(1);
  if (e2 && e2.message.includes('variant_prices')) {
    console.log('variant_prices column does not exist yet on products');
  } else {
    console.log('products.variant_prices column exists or table accessible:', d2 ? 'OK' : e2?.message);
  }

  const { data: d3, error: e3 } = await sb.from('partner_products').select('origin').limit(1);
  if (e3 && e3.message.includes('origin')) {
    console.log('origin column does not exist yet on partner_products');
  } else {
    console.log('partner_products.origin column exists or table accessible:', d3 ? 'OK' : e3?.message);
  }

  const { data: d4, error: e4 } = await sb.from('partner_products').select('variant_prices').limit(1);
  if (e4 && e4.message.includes('variant_prices')) {
    console.log('variant_prices column does not exist yet on partner_products');
  } else {
    console.log('partner_products.variant_prices column exists or table accessible:', d4 ? 'OK' : e4?.message);
  }

  // Try to add columns using rpc if available, otherwise we'll handle it gracefully
  // The anon key can't run DDL, so we'll make the app code handle null values gracefully
  console.log('\nNote: If columns do not exist, add them via Supabase Dashboard SQL Editor:');
  console.log('ALTER TABLE products ADD COLUMN IF NOT EXISTS origin text;');
  console.log('ALTER TABLE products ADD COLUMN IF NOT EXISTS variant_prices jsonb;');
  console.log('ALTER TABLE partner_products ADD COLUMN IF NOT EXISTS origin text;');  
  console.log('ALTER TABLE partner_products ADD COLUMN IF NOT EXISTS variant_prices jsonb;');
}

migrate();
