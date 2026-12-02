// One contact sheet of every saved share image, in manifest order, each
// labelled with its page path, so all the previews can be reviewed in one look.
// Adapted from scripts/work-intake/sheet.cjs.
//
//   node scripts/link-previews/contact-sheet.cjs [out] [cols] [thumbWidth]
//
// Writes docs/link-previews-sheet.jpg by default. Home's card (public/og/share.jpg)
// comes first: it is the site share card, kept as it is.
const path = require("path");
const fs = require("fs");
const sharp = require("sharp");

const root = process.cwd();
const [outArg, colsArg, widthArg] = process.argv.slice(2);
const out = path.resolve(root, outArg || "docs/link-previews-sheet.jpg");
const cols = Number(colsArg || 5);
const thumbW = Number(widthArg || 440);
const thumbH = Math.round((thumbW * 630) / 1200);
const labelH = 26;
const gap = 8;

(async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "og-images.json"), "utf8"));
  const items = [
    { label: "/  (site share card, unchanged)", file: "public/og/share.jpg" },
    ...manifest.entries.map((entry) => ({ label: entry.path, file: `public/og/${entry.id}.jpg` })),
  ];
  const missing = items.filter((item) => !fs.existsSync(path.join(root, item.file)));
  if (missing.length) throw new Error(`not saved yet: ${missing.map((item) => item.label).join(", ")}`);

  const rows = Math.ceil(items.length / cols);
  const layers = [];
  for (let k = 0; k < items.length; k++) {
    const left = gap + (k % cols) * (thumbW + gap);
    const top = gap + Math.floor(k / cols) * (thumbH + labelH + gap);
    const file = path.join(root, items[k].file);
    const kb = Math.round(fs.statSync(file).size / 1024);
    layers.push({ input: await sharp(file).resize(thumbW, thumbH, { fit: "cover" }).png().toBuffer(), left, top });
    const text = `${items[k].label}  ·  ${kb} KB`.replace(/[&<>]/g, "+");
    layers.push({
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${thumbW}" height="${labelH}"><rect width="100%" height="100%" fill="#111"/><text x="6" y="18" font-family="Arial" font-size="14" fill="#ddd">${text}</text></svg>`,
      ),
      left,
      top: top + thumbH,
    });
  }
  await sharp({
    create: {
      width: cols * (thumbW + gap) + gap,
      height: rows * (thumbH + labelH + gap) + gap,
      channels: 3,
      background: "#333",
    },
  })
    .composite(layers)
    .jpeg({ quality: 82 })
    .toFile(out);
  console.log(path.relative(root, out), items.length, "images");
})();
