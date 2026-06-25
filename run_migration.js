const https = require('https');
const fs    = require('fs');
const path  = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const PROJECT_REF   = 'hktiibwedhlcvcknmwmq';
const SERVICE_KEY   = process.env.SUPABASE_SERVICE_KEY;
const file = '021_stock_quantity.sql';

function executeSql(sql) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ query: sql });
    const options = {
      hostname: 'api.supabase.com',
      path:     `/v1/projects/${PROJECT_REF}/database/query`,
      method:   'POST',
      headers:  {
        'Content-Type':   'application/json',
        'Authorization':  `Bearer ${SERVICE_KEY}`,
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
  const filePath = path.join(__dirname, 'migrations', file);
  const sql      = fs.readFileSync(filePath, 'utf8');

  console.log(`📄 Applying ${file}...`);
  const result = await executeSql(sql);

  if (result.status === 200 || result.status === 201) {
    console.log(`✅ ${file} — OK\n`);
  } else {
    console.log(`⚠️  ${file} — Status: ${result.status}`);
    console.log('Response:', JSON.stringify(result.body, null, 2), '\n');
  }
}
main();
