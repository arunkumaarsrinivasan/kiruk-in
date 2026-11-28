// One-off: writes the first og-images.json (the share-image manifest) for every
// public page outside /work. After this the manifest is kept by hand and by the
// Link Previews tool; do not re-run it over saved entries (it resets them).
//
//   node scripts/link-previews/seed-manifest.cjs
const fs = require("fs");
const path = require("path");

const root = process.cwd();
const out = path.join(root, "og-images.json");
if (fs.existsSync(out) && !process.argv.includes("--force")) {
  console.error("og-images.json exists; pass --force to overwrite it.");
  process.exit(1);
}

const S = "og/sources/";
const centre = { x: 0.5, y: 0.5 };
const one = (file, focus = centre, zoom) => ({ src: S + file, focus, ...(zoom ? { zoom } : {}) });

const entry = (id, pagePath, title, group, image = null, theme = "light") => ({
  id,
  path: pagePath,
  title,
  group,
  theme,
  image,
  layout: image ? "type-and-image" : "type-only",
  version: null,
  savedHash: null,
});

const frontmatter = (file) => {
  const text = fs.readFileSync(file, "utf8");
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
  const get = (key) => block.match(new RegExp(`^${key}:\\s*(.*)$`, "m"))?.[1].trim().replace(/^["']|["']$/g, "");
  return { title: get("title") };
};

const MAKING = [
  ["loader-eye", one("making-loader-eye-poster-2003.jpg")],
  ["1970-phosphor", one("making-1970-phosphor-poster.jpg")],
  ["glsl-eye", one("making-glsl-eye-gen2-2003.webp")],
  ["svg-eye-mark", null],
  ["blink-cut", one("making-blink-cut-cut-1970-1981.webp")],
  ["grid-measure", one("making-grid-measure-grid-ours.webp")],
  ["page-is-the-light", one("making-page-is-the-light-screen-1995.webp", { x: 0.5, y: 0 })],
  ["worker-host", null],
  ["calm", null],
  ["no-words", null],
  ["one-person", null],
  ["whole-face", null],
  ["procedural-eye", null],
  ["real-eye-photo", one("making-real-eye-photo-grid-yours.webp")],
  ["1970-as-ascii", null],
  ["loader-words", null],
  ["opening-rounds", null],
];

const SKILLS = fs
  .readdirSync(path.join(root, ".claude", "skills"))
  .filter((name) => name.startsWith("eye-"))
  .sort((a, b) => Number(b === "eye-loader-system") - Number(a === "eye-loader-system") || a.localeCompare(b));

const manifest = {
  system: {
    template: "plate",
    color: "#000000",
    domain: "kiruk.in",
    font: { family: "StackSansHeadline", titleWeight: 700, labelWeight: 500 },
    colors: {
      light: { background: "#f4f4f2", ink: "#0a0a0a", label: "#6e6e6e" },
      dark: { background: "#0a0a0a", ink: "#f4f4f2", label: "#8a8a86" },
      panel: "#0a0a0a",
    },
    margin: 56,
    textBottom: 80,
    panelGap: 48,
    panelWidth: 540,
    labelSize: 24,
    labelLineHeight: 1.3,
    labelGap: 48,
    lineHeight: 0.9,
    titleSize: { min: 40, max: 150 },
    maxLines: 4,
  },
  // Sitemap paths the tool leaves alone (a path covers everything under it).
  skip: [
    { path: "/", reason: "Home keeps the site share card, public/og/share.jpg (eye-share-card skill)." },
    { path: "/work", reason: "Work index and cases are part 2, built from each case's hero scene." },
  ],
  entries: [
    entry("arun-kumaar-sreenivasan", "/arun-kumaar-sreenivasan", "Arun Kumaar Sreenivasan\nDesign Engineer, Bengaluru, India", "Pages"),
    entry("hire", "/hire", "Hire a Design Engineer & Creative Developer in India", "Pages"),
    entry("contact", "/contact", "Contact & hire", "Pages"),
    entry(
      "notebook",
      "/notebook",
      "Read",
      "Pages",
      {
        sheet: [
          S + "notebook-variation-keeps-me-alive-spread.jpg",
          S + "making-loader-eye-poster-2003.jpg",
          S + "making-blink-cut-cut-1970-1981.webp",
          S + "making-real-eye-photo-grid-yours.webp",
        ],
        columns: 2,
      },
      "dark",
    ),
    entry(
      "making",
      "/making",
      "How this was made",
      "Pages",
      {
        sheet: [
          S + "making-loader-eye-poster-2003.jpg",
          S + "making-1970-phosphor-poster.jpg",
          S + "making-glsl-eye-gen2-2003.webp",
          S + "making-blink-cut-cut-1970-1981.webp",
          S + "making-real-eye-photo-grid-yours.webp",
          S + "making-grid-measure-grid-ours.webp",
        ],
        columns: 2,
      },
      "dark",
    ),
    entry("progress", "/progress", "Progress", "Pages"),
    entry("roadmap", "/roadmap", "Roadmap", "Pages"),
    entry(
      "notebook-variation-keeps-me-alive",
      "/notebook/variation-keeps-me-alive",
      frontmatter(path.join(root, "content/blog/life/variation-keeps-me-alive.mdx")).title,
      "Notebook",
      one("notebook-variation-keeps-me-alive-spread.jpg"),
    ),
    ...MAKING.map(([slug, image]) =>
      entry(`making-${slug}`, `/making/${slug}`, frontmatter(path.join(root, `content/making/${slug}.mdx`)).title, "Making", image),
    ),
    ...["how-i-work", "experience"].map((slug) =>
      entry(`practice-${slug}`, `/practice/${slug}`, frontmatter(path.join(root, `content/practice/${slug}.mdx`)).title, "Practice"),
    ),
    ...SKILLS.map((name) => entry(`skills-${name}`, `/skills/${name}`, name, "Skills")),
  ],
};

for (const item of manifest.entries) {
  const sources = !item.image ? [] : item.image.sheet ?? [item.image.src];
  for (const src of sources) if (!fs.existsSync(path.join(root, src))) throw new Error(`${item.id}: missing ${src}`);
  if (!item.title) throw new Error(`${item.id}: no title`);
}

fs.writeFileSync(out, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${manifest.entries.length} entries written to og-images.json`);
