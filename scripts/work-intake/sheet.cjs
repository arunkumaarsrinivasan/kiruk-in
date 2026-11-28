// Contact sheets for a folder of images, so a source dump can be read at a glance.
// Files need no extension (a .fig or .deck is a zip whose images/ entries are bare hashes).
//
//   node scripts/work-intake/sheet.cjs <imagesDir> <outPrefix> [cols] [rows] [thumbWidth] [minBytes]
//
// Writes <outPrefix>-01.jpg, -02.jpg, ... (largest files first) and <outPrefix>-index.tsv
// (index, file name, format, width, height, bytes). Write the output outside the repo
// when the source is confidential.
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');

const [dir, outPrefix, colsArg, rowsArg, widthArg, minArg] = process.argv.slice(2);
if (!dir || !outPrefix) {
  console.error('usage: node sheet.cjs <imagesDir> <outPrefix> [cols] [rows] [thumbWidth] [minBytes]');
  process.exit(1);
}
const cols = Number(colsArg || 6);
const rows = Number(rowsArg || 5);
const thumbW = Number(widthArg || 300);
const minBytes = Number(minArg || 0);
const thumbH = Math.round(thumbW * 0.68);
const labelH = 22;
const gap = 6;

(async () => {
  const items = [];
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size < minBytes) continue;
    try {
      const meta = await sharp(file, { limitInputPixels: false }).metadata();
      items.push({ name, file, size: stat.size, w: meta.width, h: meta.height, format: meta.format });
    } catch {
      // not an image
    }
  }
  items.sort((a, b) => b.size - a.size);
  fs.writeFileSync(
    `${outPrefix}-index.tsv`,
    items.map((it, i) => [i, it.name, it.format, it.w, it.h, it.size].join('\t')).join('\n'),
  );

  const perSheet = cols * rows;
  const width = cols * (thumbW + gap) + gap;
  const height = rows * (thumbH + labelH + gap) + gap;
  for (let sheet = 0; sheet * perSheet < items.length; sheet++) {
    const chunk = items.slice(sheet * perSheet, (sheet + 1) * perSheet);
    const layers = [];
    for (let k = 0; k < chunk.length; k++) {
      const it = chunk[k];
      const left = gap + (k % cols) * (thumbW + gap);
      const top = gap + Math.floor(k / cols) * (thumbH + labelH + gap);
      const thumb = await sharp(it.file, { limitInputPixels: false })
        .resize(thumbW, thumbH, { fit: 'contain', background: '#222' })
        .png()
        .toBuffer();
      layers.push({ input: thumb, left, top });
      const text = `${sheet * perSheet + k} ${it.name.slice(0, 8)} ${it.w}x${it.h}`.replace(/[&<>]/g, '+');
      const label = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${thumbW}" height="${labelH}"><rect width="100%" height="100%" fill="#000"/><text x="4" y="16" font-family="Arial" font-size="14" fill="#fff">${text}</text></svg>`,
      );
      layers.push({ input: label, left, top: top + thumbH });
    }
    const out = `${outPrefix}-${String(sheet + 1).padStart(2, '0')}.jpg`;
    await sharp({ create: { width, height, channels: 3, background: '#444' } })
      .composite(layers)
      .jpeg({ quality: 78 })
      .toFile(out);
    console.log(out, chunk.length);
  }
  console.log('total', items.length);
})();
