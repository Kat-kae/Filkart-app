const sharp = require('sharp');
const path = require('path');

async function main() {
  const logoPath = path.join(__dirname, 'assets', 'filkart_logo.png');
  const outputPath = path.join(__dirname, 'assets', 'adaptive-icon-foreground.png');

  // Android adaptive icons: 108dp canvas, 72dp safe zone = 66.7%
  // For a 1024x1024 output, safe zone is ~683x683 centered
  // Logo should fit WELL INSIDE the safe zone (~550px) to have breathing room
  const canvasSize = 1024;
  const logoSize = 520; // ~50% of canvas = very generous padding

  // Read and resize logo
  const resizedLogo = await sharp(logoPath)
    .resize(logoSize, logoSize, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .png()
    .toBuffer();

  // Create white canvas and composite logo centered
  const offset = Math.round((canvasSize - logoSize) / 2);
  
  await sharp({
    create: {
      width: canvasSize,
      height: canvasSize,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 255 }
    }
  })
  .composite([{ input: resizedLogo, left: offset, top: offset }])
  .png()
  .toFile(outputPath);

  console.log(`✅ Adaptive icon created: ${outputPath}`);
  console.log(`   Canvas: ${canvasSize}x${canvasSize}, Logo: ${logoSize}x${logoSize}, Offset: ${offset}px`);
}

main().catch(e => { console.error('❌ Error:', e.message); process.exit(1); });
