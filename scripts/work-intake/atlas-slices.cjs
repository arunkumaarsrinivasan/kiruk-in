// Cut full-page screenshots (and plain images) into atlas tiles.
//
//   node scripts/work-intake/atlas-slices.cjs <spec.json> <outDir> <manifest.json>
//
// spec.json: [{ "id": "<cluster>", "sources": [{ "file": "<path>", "cut": "desktop" | "phone" | "whole", "dropLast": true }] }]
//   desktop  slices a 1440-wide page into 1440x900 screens
//   phone    slices a 390-point page (any pixel ratio) into 390x844 screens
//   whole    keeps the image as one tile
//   dropLast drops a page's last slice (the footer every page shares)
// Slices that are nearly one flat colour are skipped. Writes <outDir>/<cluster>/<NN>-lg.webp
// (at most 640 x 900) and a manifest of each tile's size; atlas-sprites.cjs packs them next.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const [specFile, outDir, manifestFile] = process.argv.slice(2);
if (!manifestFile) {
  console.error('usage: node atlas-slices.cjs <spec.json> <outDir> <manifest.json>');
  process.exit(1);
}

const FRAME = { desktop: [1440, 900], phone: [390, 844] };

async function flat(buf) {
  const { channels } = await sharp(buf).stats();
  return channels.slice(0, 3).reduce((a, c) => a + c.stdev, 0) / 3 < 7;
}

async function slices(source) {
  const img = sharp(source.file, { limitInputPixels: false });
  const { width, height } = await img.metadata();
  if (source.cut === 'whole') return [await img.png().toBuffer()];
  const [fw, fh] = FRAME[source.cut];
  const scale = width / fw;
  const step = Math.round(fh * scale);
  const out = [];
  for (let top = 0; top + step * 0.55 <= height; top += step) {
    const h = Math.min(step, height - top);
    let buf = await sharp(source.file, { limitInputPixels: false }).extract({ left: 0, top, width, height: h }).png().toBuffer();
    if (h < step) buf = await sharp(buf).extend({ bottom: step - h, background: '#0a0a0a' }).png().toBuffer();
    out.push(buf);
  }
  if (source.dropLast && out.length > 1) out.pop();
  const kept = [];
  for (const b of out) if (!(await flat(b))) kept.push(b);
  return kept;
}

(async () => {
  const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
  const manifest = [];
  let bytes = 0;
  for (const c of spec) {
    const dir = path.join(outDir, c.id);
    fs.mkdirSync(dir, { recursive: true });
    const tiles = [];
    for (const s of c.sources) {
      for (const buf of await slices(s)) {
        const n = String(tiles.length + 1).padStart(2, '0');
        const info = await sharp(buf).resize(640, 900, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 74, effort: 5 }).toFile(path.join(dir, `${n}-lg.webp`));
        bytes += info.size;
        tiles.push({ n, w: info.width, h: info.height });
      }
    }
    manifest.push({ id: c.id, tiles });
    console.log(c.id, tiles.length, Math.round(bytes / 1024) + ' KB so far');
  }
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1));
})();
