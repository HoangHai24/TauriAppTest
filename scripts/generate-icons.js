#!/usr/bin/env node
/**
 * Tạo icon PNG đơn giản cho Tauri app bằng Node.js thuần (không cần thư viện ngoài).
 * Tạo một PNG hợp lệ với gradient màu tím/xanh.
 */

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const iconsDir = path.join(__dirname, "../src-tauri/icons");
if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir, { recursive: true });

function createPNG(width, height) {
  // PNG header
  const header = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  function chunk(type, data) {
    const typeBuffer = Buffer.from(type, "ascii");
    const crc = crc32(Buffer.concat([typeBuffer, data]));
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc);
    return Buffer.concat([length, typeBuffer, data, crcBuf]);
  }

  // CRC32 implementation
  function crc32(buf) {
    const table = makeCRCTable();
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function makeCRCTable() {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[i] = c;
    }
    return table;
  }

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;  // bit depth
  ihdrData[9] = 6;  // color type: RGBA
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace
  const ihdr = chunk("IHDR", ihdrData);

  // Image data: gradient purple to blue (RGBA)
  const scanlines = [];
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(1 + width * 4); // RGBA = 4 bytes per pixel
    row[0] = 0; // filter type: None
    for (let x = 0; x < width; x++) {
      const cx = x - width / 2;
      const cy = y - height / 2;
      const dist = Math.sqrt(cx * cx + cy * cy) / (width / 2);
      const t = y / height;

      // Background gradient purple -> blue
      let r = Math.round(102 + (118 - 102) * t);
      let g = Math.round(126 + (75 - 126) * t);
      let b = Math.round(234 + (162 - 234) * t);
      let a = 255;

      // Rounded corners: transparent outside circle
      if (dist > 0.95) {
        a = 0;
      } else if (dist > 0.85) {
        a = Math.round(255 * (1 - (dist - 0.85) / 0.1));
      }

      // Draw a layered shape in the center
      const angle = Math.atan2(cy, cx);
      const innerDist = dist * (1 + 0.15 * Math.cos(angle * 6));

      if (innerDist < 0.55) {
        const blend = 1 - innerDist / 0.55;
        r = Math.round(r + (200 - r) * blend * 0.8);
        g = Math.round(g + (210 - g) * blend * 0.6);
        b = Math.round(b + (255 - b) * blend * 0.5);
      }

      // Clamp
      r = Math.min(255, Math.max(0, r));
      g = Math.min(255, Math.max(0, g));
      b = Math.min(255, Math.max(0, b));

      row[1 + x * 4] = r;
      row[2 + x * 4] = g;
      row[3 + x * 4] = b;
      row[4 + x * 4] = a;
    }
    scanlines.push(row);
  }
  const rawData = Buffer.concat(scanlines);
  const compressed = zlib.deflateSync(rawData, { level: 6 });
  const idat = chunk("IDAT", compressed);

  // IEND chunk
  const iend = chunk("IEND", Buffer.alloc(0));

  return Buffer.concat([header, ihdr, idat, iend]);
}

// Tạo các icon sizes cần thiết
const sizes = [
  { file: "32x32.png", size: 32 },
  { file: "128x128.png", size: 128 },
  { file: "128x128@2x.png", size: 256 },
];

for (const { file, size } of sizes) {
  const png = createPNG(size, size);
  const outPath = path.join(iconsDir, file);
  fs.writeFileSync(outPath, png);
  console.log(`✓ Tạo ${file} (${size}x${size})`);
}

// icon.ico = icon Windows (dùng 32x32 PNG như placeholder)
const ico32 = createPNG(32, 32);
fs.writeFileSync(path.join(iconsDir, "icon.png"), createPNG(512, 512));
console.log("✓ Tạo icon.png (512x512)");

// Tạo .ico đơn giản bằng cách gói PNG vào ICO format
function createICO(pngBuffer) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);    // reserved
  header.writeUInt16LE(1, 2);    // type: 1 = ICO
  header.writeUInt16LE(1, 4);    // count: 1 image

  const dirEntry = Buffer.alloc(16);
  dirEntry[0] = 32;               // width (0 = 256)
  dirEntry[1] = 32;               // height
  dirEntry[2] = 0;                // color count
  dirEntry[3] = 0;                // reserved
  dirEntry.writeUInt16LE(1, 4);   // planes
  dirEntry.writeUInt16LE(32, 6);  // bit count
  dirEntry.writeUInt32LE(pngBuffer.length, 8);  // size of image data
  dirEntry.writeUInt32LE(6 + 16, 12);           // offset to image data

  return Buffer.concat([header, dirEntry, pngBuffer]);
}

const ico = createICO(ico32);
fs.writeFileSync(path.join(iconsDir, "icon.ico"), ico);
console.log("✓ Tạo icon.ico");

console.log("\n✅ Tất cả icons đã được tạo trong src-tauri/icons/");
