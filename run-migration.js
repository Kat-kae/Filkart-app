// Apply SQL migration via Supabase Management API
const https = require('https');
const fs    = require('fs');
const path  = require('path');

const TOKEN       = process.env.SUPABASE_TOKEN || 'YOUR_SUPABASE_TOKEN';
const PROJECT_REF = 'hktiibwedhlcvcknmwmq';

function executeSql(sql) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ query: sql });
    const options = {
      hostname: 'api.supabase.com',
      path:     `/v1/projects/${PROJECT_REF}/database/query`,
      method:   'POST',
      headers:  {
        'Content-Type':   'application/json',
        'Authorization':  `Bearer ${TOKEN}`,
        'Content-Length': Buffer.byteLength(body),
      },
    };
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function main() {
  console.log('📄 Applying 008_network_view_functions.sql...');
  const sqlPath = path.join(__dirname, 'supabase', 'migrations', '008_network_view_functions.sql');
  const sql     = fs.readFileSync(sqlPath, 'utf8');

  const result = await executeSql(sql);
  if (result.status === 200 || result.status === 201) {
    console.log('✅ Migration applied successfully!');
  } else {
    console.log(`⚠️  Status: ${result.status}`);
    console.log('Response:', JSON.stringify(result.body, null, 2));
  }
}

main().catch(console.error);
