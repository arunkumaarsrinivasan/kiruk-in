// Export chosen source images as web pictures and print their sizes.
// The source is a folder of extracted images outside the repo; nothing here reads the repo's own files.
//
//   node scripts/work-intake/sketches.cjs <imagesDir> <outDir> <list.json> [longSide] [quality]
//
// list.json: [{ "hash": "<file name in imagesDir, or its first characters>", "name": "01-product-map", "rotate": 0 }]
// Writes <outDir>/<name>.webp (EXIF stripped) and prints { name, width, height, bytes } as JSON lines.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const [dir, outDir, listFile, longArg, qArg] = process.argv.slice(2);
if (!dir || !outDir || !listFile) {
  console.error('usage: node sketches.cjs <imagesDir> <outDir> <list.json> [longSide] [quality]');
  process.exit(1);
}
const longSide = Number(longArg || 1600);
const quality = Number(qArg || 76);

(async () => {
  const names = fs.readdirSync(dir);
  const list = JSON.parse(fs.readFileSync(listFile, 'utf8'));
  fs.mkdirSync(outDir, { recursive: true });
  for (const item of list) {
    const file = names.find((n) => n === item.hash || n.startsWith(item.hash));
    if (!file) throw new Error(`no source image for ${item.hash}`);
    let img = sharp(path.join(dir, file), { limitInputPixels: false }).rotate();
    if (item.rotate) img = sharp(await img.toBuffer()).rotate(item.rotate);
    const out = path.join(outDir, `${item.name}.webp`);
    const info = await img
      .resize(longSide, longSide, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality, effort: 5 })
      .toFile(out);
    console.log(JSON.stringify({ name: item.name, width: info.width, height: info.height, bytes: info.size }));
  }
})();
