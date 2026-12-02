// Cut the Square Bridge Figma "Reference" page into atlas tiles.
//
//   node scripts/work-intake/atlas.cjs <rendersDir> <frames.json> <sketchesDir> <outDir> <manifest.json>
//
// rendersDir   one PNG per Reference section, rendered by Figma at a known width
//              (student.png, placement.png, hiring.png, landing.png, brandbook.png, logo.png, archive.png)
// frames.json  per section: its size and every screen frame in it, with each raster fill
//              inside the frame (decoded from the .fig; see the session notes for frames.cjs)
// sketchesDir  the notebook photos, named NN-<hash> in page order
//
// Every raster fill inside a screen is blurred before export: the screens use stock
// photos of people as placeholders, and those are not published. Vector UI stays sharp.
// The logo marks are the exception: their only raster fills are gradients behind the mark.
// Writes <outDir>/<cluster>/<n>.webp (small) and <n>-lg.webp (at most 640 wide), and a
// manifest of clusters and tiles.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const [rendersDir, framesFile, sketchesDir, outDir, manifestFile] = process.argv.slice(2);
if (!manifestFile) {
  console.error('usage: node atlas.cjs <rendersDir> <frames.json> <sketchesDir> <outDir> <manifest.json>');
  process.exit(1);
}
const RENDER = { student: 'student', placement: 'po', hiring: 'hr', landing: 'landing', brandbook: 'brand', logo: 'logo', archive: 'archive' };
const ref = JSON.parse(fs.readFileSync(framesFile, 'utf8'));

const groupOf = (section, name) => (ref[section].groups.find((g) => g.name === name) || { frames: [] }).frames;
const all = (section) => ref[section].groups.flatMap((g) => g.frames);
const ONBOARDING = /sign|otp|personal|educational|having|terms|thank|doc|forget|college info|eligib/i;

// The clusters, in the order the atlas lists them. Each draws from sections of the page.
const CLUSTERS = [
  { id: 'sketches', from: 'sketches' },
  { id: 'first-iteration', frames: () => groupOf('archive', 'First Iteration'), section: 'archive' },
  { id: 'next-iteration', frames: () => groupOf('archive', 'Next Iteration'), section: 'archive' },
  { id: 'marks', frames: () => all('logo'), section: 'logo' },
  { id: 'brand-books', frames: () => all('brandbook'), section: 'brandbook' },
  { id: 'landing', frames: () => all('landing'), section: 'landing' },
  { id: 'link-onboarding', frames: () => all('student').filter((f) => ONBOARDING.test(f.name) || f.name === 'Frame 1597882342'), section: 'student' },
  { id: 'link-profile', frames: () => all('student').filter((f) => !(ONBOARDING.test(f.name) || f.name === 'Frame 1597882342')), section: 'student' },
  { id: 'quest-onboarding', frames: () => groupOf('placement', 'Onboarding'), section: 'placement' },
  { id: 'quest-dashboard', frames: () => [...groupOf('placement', '(loose)'), ...groupOf('placement', 'PO Screens')], section: 'placement' },
  { id: 'quest-jobs', frames: () => [...groupOf('placement', 'Job Requesting'), ...groupOf('placement', 'Manaage Jobs')], section: 'placement' },
  { id: 'quest-students', frames: () => ['Studnets', 'Common feature', 'Email Template', 'Booking'].flatMap((n) => groupOf('placement', n)), section: 'placement' },
  { id: 'quest-settings', frames: () => [...groupOf('placement', 'Setting'), ...groupOf('placement', 'FAQ')], section: 'placement' },
  { id: 'pick-onboarding', frames: () => groupOf('hiring', 'Sub Hr Onboarding'), section: 'hiring' },
  { id: 'pick-dashboard', frames: () => [...groupOf('hiring', '(loose)'), ...groupOf('hiring', 'HR Screens')], section: 'hiring' },
  { id: 'pick-jobs', frames: () => ['Job Posting', 'Job Request For HR', 'Invite College'].flatMap((n) => groupOf('hiring', n)), section: 'hiring' },
  { id: 'pick-interviews', frames: () => ['Interview Screens', 'Rounds Adding', 'Chat', 'Booking Screen'].flatMap((n) => groupOf('hiring', n)), section: 'hiring' },
  { id: 'pick-team', frames: () => ['Hiring Manager', 'Assigning Hr'].flatMap((n) => groupOf('hiring', n)), section: 'hiring' },
  {
    id: 'empty-states',
    frames: () => [...groupOf('placement', 'Empty State Illustrations').map((f) => ({ ...f, section: 'placement' })), ...groupOf('hiring', 'Empty State Illustrations').map((f) => ({ ...f, section: 'hiring' }))],
  },
];

const renders = {};
async function render(section) {
  if (!renders[section]) {
    const file = path.join(rendersDir, `${RENDER[section]}.png`);
    const meta = await sharp(file, { limitInputPixels: false }).metadata();
    renders[section] = { file, scale: meta.width / ref[section].w, width: meta.width, height: meta.height };
  }
  return renders[section];
}

async function cutFrame(section, f) {
  const r = await render(section);
  const s = r.scale;
  const left = Math.max(0, Math.round(f.x * s));
  const top = Math.max(0, Math.round(f.y * s));
  const width = Math.min(r.width - left, Math.round(f.w * s));
  const height = Math.min(r.height - top, Math.round(f.h * s));
  let buf = await sharp(r.file, { limitInputPixels: false }).extract({ left, top, width, height }).png().toBuffer();
  const blurs = [];
  // the marks sit on gradient fills; there is nothing to hide there
  for (const im of section === 'logo' ? [] : f.imgs || []) {
    const bl = Math.max(0, Math.round(im.x * s));
    const bt = Math.max(0, Math.round(im.y * s));
    const bw = Math.min(width - bl, Math.round(im.w * s));
    const bh = Math.min(height - bt, Math.round(im.h * s));
    if (bw < 4 || bh < 4) continue;
    const sigma = Math.max(4, Math.min(bw, bh) / 5);
    const patch = await sharp(buf).extract({ left: bl, top: bt, width: bw, height: bh }).blur(sigma).toBuffer();
    blurs.push({ input: patch, left: bl, top: bt });
  }
  if (blurs.length) buf = await sharp(buf).composite(blurs).png().toBuffer();
  return { buf, width, height, blurred: blurs.length };
}

async function save(buf, dir, n) {
  const small = await sharp(buf).resize(280, 420, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 70, effort: 5 }).toFile(path.join(dir, `${n}.webp`));
  const large = await sharp(buf).resize(640, 1400, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 74, effort: 5 }).toFile(path.join(dir, `${n}-lg.webp`));
  return { w: large.width, h: large.height, bytes: small.size + large.size };
}

(async () => {
  const manifest = [];
  let total = 0;
  for (const c of CLUSTERS) {
    const dir = path.join(outDir, c.id);
    fs.mkdirSync(dir, { recursive: true });
    const tiles = [];
    if (c.from === 'sketches') {
      const files = fs.readdirSync(sketchesDir).sort();
      for (const [i, file] of files.entries()) {
        const buf = await sharp(path.join(sketchesDir, file), { limitInputPixels: false }).rotate().resize(1400, 1400, { fit: 'inside' }).png().toBuffer();
        const n = String(i + 1).padStart(2, '0');
        const out = await save(buf, dir, n);
        total += out.bytes;
        tiles.push({ n, w: out.w, h: out.h });
      }
    } else {
      // reading order on the canvas: rows top to bottom, then left to right
      const frames = c.frames().slice().sort((a, b) => (Math.abs(a.y - b.y) > 200 ? a.y - b.y : a.x - b.x));
      for (const [i, f] of frames.entries()) {
        const cut = await cutFrame(f.section || c.section, f);
        const n = String(i + 1).padStart(2, '0');
        const out = await save(cut.buf, dir, n);
        total += out.bytes;
        tiles.push({ n, w: out.w, h: out.h, frame: f.id, name: f.name, blurred: cut.blurred });
      }
    }
    manifest.push({ id: c.id, tiles });
    console.log(c.id, tiles.length, Math.round(total / 1024) + ' KB so far');
  }
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1));
})();
