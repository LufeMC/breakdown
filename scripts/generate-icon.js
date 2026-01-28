/**
 * Simple icon generator for Breakdown app
 * Creates a 512x512 PNG icon with the app's pastel color scheme
 *
 * This creates a simple icon with:
 * - Lavender background
 * - "B" letter representing "Breakdown"
 * - Rounded corners (conceptually - PNG is square)
 */

const fs = require('fs');
const path = require('path');

// Simple 16x16 icon pattern (will be scaled up)
// Using a simple approach: create a basic icon template
// For production, you'd want a proper designed icon

// Create a simple 512x512 PNG with solid color background
// This is a minimal PNG implementation

function createPNG(width, height, colorCallback) {
  // PNG signature
  const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

  // CRC32 lookup table
  const crcTable = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = ((c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
    }
    crcTable[n] = c;
  }

  function crc32(data) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < data.length; i++) {
      crc = crcTable[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function createChunk(type, data) {
    const typeBuffer = Buffer.from(type, 'ascii');
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length, 0);

    const crcData = Buffer.concat([typeBuffer, data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(crcData), 0);

    return Buffer.concat([length, typeBuffer, data, crc]);
  }

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 2;  // color type: RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Image data
  const rawData = [];
  for (let y = 0; y < height; y++) {
    rawData.push(0); // filter byte for each row
    for (let x = 0; x < width; x++) {
      const [r, g, b] = colorCallback(x, y, width, height);
      rawData.push(r, g, b);
    }
  }

  // Compress with zlib (deflate)
  const zlib = require('zlib');
  const compressed = zlib.deflateSync(Buffer.from(rawData), { level: 9 });

  // IEND chunk
  const iend = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([
    signature,
    createChunk('IHDR', ihdr),
    createChunk('IDAT', compressed),
    iend
  ]);
}

// Breakdown app colors (pastel)
const LAVENDER = [230, 230, 250];  // #E6E6FA - background
const CORAL = [255, 127, 80];      // #FF7F50 - accent
const WHITE = [255, 255, 255];

// Create the icon
const size = 512;
const icon = createPNG(size, size, (x, y, w, h) => {
  const centerX = w / 2;
  const centerY = h / 2;

  // Distance from center
  const dx = x - centerX;
  const dy = y - centerY;
  const dist = Math.sqrt(dx * dx + dy * dy);

  // Rounded rectangle check (approximate circle for simplicity)
  const radius = size * 0.45;
  const innerRadius = size * 0.35;

  if (dist > radius) {
    // Outside - transparent-ish (use lavender for solid look)
    return [240, 240, 245];
  }

  // Draw a "B" letter
  // Simple letter approximation using geometric shapes
  const relX = (x - centerX) / (size * 0.3);
  const relY = (y - centerY) / (size * 0.35);

  // Letter "B" regions
  const isVerticalBar = relX >= -0.6 && relX <= -0.3 && relY >= -0.8 && relY <= 0.8;
  const isTopBump = (
    relY >= -0.8 && relY <= -0.1 &&
    relX >= -0.3 &&
    Math.pow((relX - 0.0), 2) / 0.5 + Math.pow((relY - (-0.45)), 2) / 0.15 <= 1
  );
  const isBottomBump = (
    relY >= -0.1 && relY <= 0.8 &&
    relX >= -0.3 &&
    Math.pow((relX - 0.05), 2) / 0.6 + Math.pow((relY - 0.35), 2) / 0.2 <= 1
  );
  const isTopHorizontal = relX >= -0.6 && relX <= 0.1 && relY >= -0.8 && relY <= -0.5;
  const isMiddleHorizontal = relX >= -0.6 && relX <= 0.2 && relY >= -0.2 && relY <= 0.1;
  const isBottomHorizontal = relX >= -0.6 && relX <= 0.15 && relY >= 0.5 && relY <= 0.8;

  if (isVerticalBar || isTopBump || isBottomBump || isTopHorizontal || isMiddleHorizontal || isBottomHorizontal) {
    return CORAL;
  }

  return LAVENDER;
});

// Save the icon
const outputPath = path.join(__dirname, '..', 'build', 'icon.png');
fs.writeFileSync(outputPath, icon);
console.log(`Icon created at: ${outputPath}`);

// Also create a simpler icon for consistency
const simpleIcon = createPNG(512, 512, (x, y, w, h) => {
  const cx = w / 2;
  const cy = h / 2;
  const dist = Math.sqrt(Math.pow(x - cx, 2) + Math.pow(y - cy, 2));
  const maxDist = w * 0.45;

  if (dist > maxDist) {
    return [245, 245, 250]; // Light background outside
  }

  // Create a stylized "B" with circles
  // Top bump
  const topCx = cx + 20;
  const topCy = cy - 80;
  const topR = 100;
  const distTop = Math.sqrt(Math.pow(x - topCx, 2) + Math.pow(y - topCy, 2));

  // Bottom bump
  const botCx = cx + 30;
  const botCy = cy + 80;
  const botR = 110;
  const distBot = Math.sqrt(Math.pow(x - botCx, 2) + Math.pow(y - botCy, 2));

  // Vertical bar
  const barLeft = cx - 100;
  const barRight = cx - 50;
  const barTop = cy - 180;
  const barBot = cy + 180;
  const isBar = x >= barLeft && x <= barRight && y >= barTop && y <= barBot;

  // Horizontal connectors
  const isTopConn = x >= barLeft && x <= topCx && y >= topCy - 40 && y <= topCy - 10;
  const isMidConn = x >= barLeft && x <= Math.max(topCx, botCx) && y >= cy - 30 && y <= cy + 30;
  const isBotConn = x >= barLeft && x <= botCx && y >= botCy + 10 && y <= botCy + 40;

  // Check if inside top or bottom bump (hollow)
  const inTopBump = distTop <= topR && distTop >= topR - 50;
  const inBotBump = distBot <= botR && distBot >= botR - 50;

  if (isBar || isTopConn || isMidConn || isBotConn || (distTop <= topR && x >= barRight) || (distBot <= botR && x >= barRight)) {
    // Create a gradient effect for the B
    const progress = y / h;
    const r = Math.round(CORAL[0] * 0.9 + LAVENDER[0] * 0.1);
    const g = Math.round(CORAL[1] * 0.9 + LAVENDER[1] * 0.1);
    const b = Math.round(CORAL[2] * 0.9 + LAVENDER[2] * 0.1);
    return [r, g, b];
  }

  return LAVENDER;
});

fs.writeFileSync(outputPath, simpleIcon);
console.log(`Simple icon created at: ${outputPath}`);
