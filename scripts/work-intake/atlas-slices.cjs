// Cut full-page screenshots (and plain images) into atlas tiles.
//
//   node scripts/work-intake/atlas-slices.cjs <spec.json> <outDir> <manifest.json>
//
// spec.json: [{ "id": "<cluster>", "sources": [{ "file": "<path>", "cut": "desktop" | "phone" | "whole", "dropLast": true }] }]
//   desktop  slices a 1440-wide page into 1440x900 screens
//   phone    slices a 390-point page (any pixel ratio) into 390x844 screens
//   whole    keeps the image as one tile
//   crop     one tile from "rect": [left, top, width, height]
//   grid     cuts the image into "tile": [width, height] pieces, in its own pixels
//   pad      the whole image centred on a "bg" field of the cell's shape ("aspect", width / height)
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
  if (source.cut === 'crop') {
    const [left, top, w, h] = source.rect;
    return [await img.extract({ left, top, width: Math.min(w, width - left), height: Math.min(h, height - top) }).png().toBuffer()];
  }
  if (source.cut === 'pad') {
    const aspect = source.aspect || 1.6;
    const fw = Math.max(width, Math.round(height * aspect));
    const fh = Math.round(fw / aspect);
    const pad = Math.round(Math.max(fw, fh) * 0.12);
    const W = fw + pad * 2;
    const H = Math.round(W / aspect);
    const bg = source.bg || '#2b2b2b';
    const inner = await sharp(source.file).resize(W - pad * 2, H - pad * 2, { fit: 'inside', withoutEnlargement: false, kernel: 'nearest' }).png().toBuffer();
    return [await sharp({ create: { width: W, height: H, channels: 4, background: bg } }).composite([{ input: inner, gravity: 'centre' }]).flatten({ background: bg }).png().toBuffer()];
  }
  if (source.cut === 'grid') {
    const [tw, th] = source.tile;
    const out = [];
    for (let top = 0; top + th * 0.4 < height; top += th)
      for (let left = 0; left + tw * 0.4 < width; left += tw) {
        const buf = await sharp(source.file, { limitInputPixels: false }).extract({ left, top, width: Math.min(tw, width - left), height: Math.min(th, height - top) }).png().toBuffer();
        if (!(await flat(buf))) out.push(buf);
      }
    return out;
  }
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
