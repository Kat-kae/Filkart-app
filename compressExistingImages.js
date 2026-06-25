/**
 * Compress all existing product images in Supabase Storage.
 * Downloads each image, resizes/compresses it with sharp, and re-uploads
 * to the same path so URLs stay identical.
 */
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const sharp = require('sharp');
const https = require('https');
const http = require('http');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

const BUCKET = 'partner-products';
const MAX_WIDTH = 1080;
const JPEG_QUALITY = 75;

// Download image from URL into a Buffer
function downloadImage(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    client.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return downloadImage(res.headers.location).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      }
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    }).on('error', reject);
  });
}

// Extract storage path from a public URL
function extractStoragePath(publicUrl) {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.substring(idx + marker.length));
}

async function compressAndUpload(imageUrl) {
  const storagePath = extractStoragePath(imageUrl);
  if (!storagePath) {
    console.log(`  ⚠ Could not extract path from: ${imageUrl}`);
    return false;
  }

  try {
    // 1. Download original
    const originalBuf = await downloadImage(imageUrl);
    const originalKB = (originalBuf.length / 1024).toFixed(1);

    // 2. Get metadata to check size
    const metadata = await sharp(originalBuf).metadata();
    
    // Skip if already small (< 300KB and width <= 1080)
    if (originalBuf.length < 300 * 1024 && (metadata.width || 0) <= MAX_WIDTH) {
      console.log(`  ✓ Already optimized (${originalKB}KB, ${metadata.width}x${metadata.height}) — skipped`);
      return false;
    }

    // 3. Compress
    let pipeline = sharp(originalBuf);
    
    // Resize if wider than MAX_WIDTH
    if (metadata.width && metadata.width > MAX_WIDTH) {
      pipeline = pipeline.resize(MAX_WIDTH, null, { withoutEnlargement: true });
    }

    // Determine output format based on original
    const ext = storagePath.split('.').pop().toLowerCase();
    let compressedBuf;
    let contentType;
    
    if (ext === 'png') {
      // Convert PNG to JPEG for much smaller size (unless it has transparency)
      if (metadata.hasAlpha) {
        compressedBuf = await pipeline.png({ quality: JPEG_QUALITY, compressionLevel: 9 }).toBuffer();
        contentType = 'image/png';
      } else {
        compressedBuf = await pipeline.jpeg({ quality: JPEG_QUALITY, mozjpeg: true }).toBuffer();
        contentType = 'image/jpeg';
      }
    } else {
      compressedBuf = await pipeline.jpeg({ quality: JPEG_QUALITY, mozjpeg: true }).toBuffer();
      contentType = 'image/jpeg';
    }

    const compressedKB = (compressedBuf.length / 1024).toFixed(1);
    const reduction = ((1 - compressedBuf.length / originalBuf.length) * 100).toFixed(0);

    // 4. Re-upload to same path (upsert)
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, compressedBuf, {
        contentType,
        upsert: true,
        cacheControl: '3600',
      });

    if (error) {
      console.log(`  ✗ Upload failed for ${storagePath}: ${error.message}`);
      return false;
    }

    console.log(`  ✓ ${originalKB}KB → ${compressedKB}KB (${reduction}% smaller) — ${storagePath}`);
    return true;

  } catch (err) {
    console.log(`  ✗ Error processing ${storagePath}: ${err.message}`);
    return false;
  }
}

async function main() {
  console.log('🔍 Fetching all products from database...\n');

  // Get all products with image URLs
  const { data: products, error } = await supabase
    .from('products')
    .select('id, name, image_url, variant_prices')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch products:', error.message);
    process.exit(1);
  }

  console.log(`Found ${products.length} products.\n`);

  let totalCompressed = 0;
  let totalSkipped = 0;
  let totalFailed = 0;

  for (const product of products) {
    console.log(`\n📦 ${product.name} (${product.id})`);

    // Collect all unique image URLs for this product
    const imageUrls = new Set();

    // From image_url field
    if (product.image_url) {
      try {
        let parsed = product.image_url;
        if (typeof parsed === 'string') parsed = JSON.parse(parsed);
        if (typeof parsed === 'string') parsed = JSON.parse(parsed);
        const urls = Array.isArray(parsed) ? parsed : [parsed];
        urls.filter(Boolean).forEach(u => imageUrls.add(u));
      } catch {
        if (typeof product.image_url === 'string' && product.image_url.startsWith('http')) {
          imageUrls.add(product.image_url);
        }
      }
    }

    // From variant_prices
    if (product.variant_prices) {
      try {
        let vp = product.variant_prices;
        if (typeof vp === 'string') vp = JSON.parse(vp);
        if (typeof vp === 'string') vp = JSON.parse(vp);
        if (Array.isArray(vp)) {
          vp.forEach(v => {
            if (v?.image && v.image.startsWith('http')) imageUrls.add(v.image);
            if (v?.image_url && v.image_url.startsWith('http')) imageUrls.add(v.image_url);
            if (v?.enhanced_image && v.enhanced_image.startsWith('http')) imageUrls.add(v.enhanced_image);
          });
        }
      } catch {}
    }

    if (imageUrls.size === 0) {
      console.log('  (no images)');
      continue;
    }

    console.log(`  ${imageUrls.size} image(s) to process`);

    for (const url of imageUrls) {
      const result = await compressAndUpload(url);
      if (result === true) totalCompressed++;
      else if (result === false) totalSkipped++;
      else totalFailed++;
    }
  }

  // Also check partner_products table
  console.log('\n\n🔍 Checking partner_products table...\n');
  const { data: partnerProducts, error: ppError } = await supabase
    .from('partner_products')
    .select('id, product_name, image_urls, enhanced_image_urls')
    .order('created_at', { ascending: false });

  if (!ppError && partnerProducts) {
    console.log(`Found ${partnerProducts.length} partner products.\n`);

    for (const pp of partnerProducts) {
      console.log(`\n📦 ${pp.product_name} (${pp.id})`);

      const imageUrls = new Set();

      for (const field of ['image_urls', 'enhanced_image_urls']) {
        if (pp[field]) {
          try {
            let parsed = pp[field];
            if (typeof parsed === 'string') parsed = JSON.parse(parsed);
            if (typeof parsed === 'string') parsed = JSON.parse(parsed);
            const urls = Array.isArray(parsed) ? parsed : [parsed];
            urls.filter(Boolean).forEach(u => imageUrls.add(u));
          } catch {}
        }
      }

      if (imageUrls.size === 0) {
        console.log('  (no images)');
        continue;
      }

      console.log(`  ${imageUrls.size} image(s) to process`);

      for (const url of imageUrls) {
        const result = await compressAndUpload(url);
        if (result === true) totalCompressed++;
        else if (result === false) totalSkipped++;
        else totalFailed++;
      }
    }
  }

  console.log('\n\n════════════════════════════════════════');
  console.log(`✅ Compressed: ${totalCompressed}`);
  console.log(`⏭  Skipped (already small): ${totalSkipped}`);
  console.log(`❌ Failed: ${totalFailed}`);
  console.log('════════════════════════════════════════\n');
  console.log('Done! The URLs are the same — the Market page will now load much faster.');
}

main().catch(console.error);
