// Pack an atlas's tiles into sprite sheets, so the page loads one picture
// instead of hundreds.
//
//   node scripts/work-intake/atlas-sprites.cjs <atlasDir> <spec.json> <manifest.json> [largeQuality]
//
// atlasDir  public/work/<project>/atlas, holding <cluster>/<NN>-lg.webp (from atlas.cjs)
// spec.json [{ "id": "<cluster>", "cell": "screen" | "sketch" | "mark" | "sheet" | "phone" }], in atlas order
//
// Writes:
//   <atlasDir>/overview.webp        every tile, small: what the whole graph draws from
//   <atlasDir>/<cluster>/sheet.webp that cluster's tiles, larger: loaded when it is zoomed
// and a manifest: for each cluster, where its block sits in the overview and
// how many columns each sheet has. Each tile is cropped to its cluster's cell
// shape from the top, as the graph shows it. With largeQuality, the <NN>-lg
// files are re-encoded at that quality (they open only one at a time).
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const [atlasDir, specFile, manifestFile, largeQ] = process.argv.slice(2);
if (!manifestFile) {
  console.error('usage: node atlas-sprites.cjs <atlasDir> <spec.json> <manifest.json> [largeQuality]');
  process.exit(1);
}

// world units per cell; keep in step with CELL in src/components/work-showcase/atlas/layout.ts
const CELL = { screen: [34, 21], sketch: [19, 27], mark: [24, 24], sheet: [19, 34], phone: [13, 28] };
const OVERVIEW = 2; // pixels per world unit
const SHEET = 8;
const MAX_W = 2040;

const tilesOf = (id) =>
  fs
    .readdirSync(path.join(atlasDir, id))
    .filter((f) => /^\d+-lg\.webp$/.test(f))
    .sort();

async function cell(file, w, h) {
  return sharp(file).resize(w, h, { fit: 'cover', position: 'top' }).png().toBuffer();
}

(async () => {
  const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
  const manifest = {};
  const overview = [];
  let shelfX = 0;
  let shelfY = 0;
  let shelfH = 0;
  let bytes = 0;

  for (const c of spec) {
    const files = tilesOf(c.id);
    const [uw, uh] = CELL[c.cell];

    // the cluster's own sheet
    const sw = uw * SHEET;
    const sh = uh * SHEET;
    const sheetCols = Math.min(files.length, Math.max(1, Math.floor(MAX_W / sw)));
    const sheetRows = Math.ceil(files.length / sheetCols);
    const layers = [];
    for (const [i, f] of files.entries()) {
      layers.push({ input: await cell(path.join(atlasDir, c.id, f), sw, sh), left: (i % sheetCols) * sw, top: Math.floor(i / sheetCols) * sh });
    }
    const sheet = await sharp({ create: { width: sheetCols * sw, height: sheetRows * sh, channels: 3, background: '#d9d9d3' } })
      .composite(layers)
      .webp({ quality: 68, effort: 6 })
      .toFile(path.join(atlasDir, c.id, 'sheet.webp'));
    bytes += sheet.size;

    // its block in the overview, on a shelf
    const ow = uw * OVERVIEW;
    const oh = uh * OVERVIEW;
    const cols = Math.min(files.length, Math.ceil(Math.sqrt((files.length * oh) / ow) * 1.6));
    const rows = Math.ceil(files.length / cols);
    if (shelfX + cols * ow > MAX_W) {
      shelfX = 0;
      shelfY += shelfH;
      shelfH = 0;
    }
    for (const [i, f] of files.entries()) {
      overview.push({ input: await cell(path.join(atlasDir, c.id, f), ow, oh), left: shelfX + (i % cols) * ow, top: shelfY + Math.floor(i / cols) * oh });
    }
    manifest[c.id] = { at: [shelfX, shelfY, cols], sheetCols, count: files.length, sheetKB: Math.round(sheet.size / 1024) };
    shelfX += cols * ow;
    shelfH = Math.max(shelfH, rows * oh);
    console.log(c.id, files.length, `sheet ${sheetCols}x${sheetRows} ${Math.round(sheet.size / 1024)} KB`);
  }

  const width = Math.max(...overview.map((l) => l.left)) + Math.max(...Object.values(CELL).map((v) => v[0])) * OVERVIEW;
  const height = shelfY + shelfH;
  const out = await sharp({ create: { width, height, channels: 3, background: '#d9d9d3' } })
    .composite(overview)
    .webp({ quality: 72, effort: 6 })
    .toFile(path.join(atlasDir, 'overview.webp'));
  console.log('overview', `${out.width}x${out.height}`, Math.round(out.size / 1024) + ' KB', 'sheets', Math.round(bytes / 1024) + ' KB');

  if (largeQ) {
    let before = 0;
    let after = 0;
    for (const c of spec) {
      for (const f of tilesOf(c.id)) {
        const file = path.join(atlasDir, c.id, f);
        const src = fs.readFileSync(file);
        const buf = await sharp(src).webp({ quality: Number(largeQ), effort: 6 }).toBuffer();
        before += src.length;
        if (buf.length < src.length) {
          fs.writeFileSync(file, buf);
          after += buf.length;
        } else after += src.length;
      }
    }
    console.log('large', Math.round(before / 1024) + ' KB ->', Math.round(after / 1024) + ' KB');
  }

  fs.writeFileSync(manifestFile, JSON.stringify({ overview: [out.width, out.height], clusters: manifest }, null, 1));
})();
