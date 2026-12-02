import type { AtlasChapter } from "@/components/work-showcase/atlas/Atlas";
import type { AtlasData } from "@/components/work-showcase/atlas/layout";

/**
 * Spera as an atlas: the pencil studies for its mark (published on its own
 * behind-the-scenes chapter) and every public page of spera.bot, captured
 * on 2026-12-03 at desktop and phone width in its dark theme and cut into
 * screen-sized tiles by scripts/work-intake/atlas-slices.cjs. The strategy
 * builder is left out: it sits behind a sign-in check. Sprites by
 * scripts/work-intake/atlas-sprites.cjs.
 */
export const SPERA_ATLAS: AtlasData = {
  base: "/work/spera-platform/atlas",
  colors: { brand: "#FDC238", site: "#0a0a0a", product: "#4ade80", making: "#60a5fa", phone: "#8a8a84" },
  anchors: {
    brand: [-290, 10],
    site: [-40, -70],
    product: [230, -90],
    making: [-180, 140],
    phone: [190, 130],
  },
  clusters: [
    { id: "mark-studies", label: "mark-studies", group: "brand", cell: "sketch", note: "Pencil studies for the mark: a swallow, then five loops, then the moon, swallow and rocket kept as one shape.", tiles: [[640, 600], [640, 640], [640, 640], [640, 640], [640, 640], [640, 640], [640, 640], [640, 640], [640, 640]], sprite: [0, 0, 6], sheetCols: 9 },
    { id: "home", label: "home", group: "site", cell: "screen", note: "The landing page: the promise, the strategy deck, a backtest you can read, and live trading from the same deck.", tiles: [[640, 400], [640, 400], [640, 400], [640, 400], [640, 400], [640, 400], [640, 400], [640, 400], [640, 400], [640, 400]], sprite: [228, 0, 4], sheetCols: 7 },
    { id: "philosophy", label: "philosophy", group: "site", cell: "screen", note: "The decisions that made Spera, each with the product screen that carries it.", tiles: [[640, 400], [640, 400], [640, 400], [640, 400], [640, 400], [640, 400], [640, 400], [640, 400]], sprite: [500, 0, 4], sheetCols: 7 },
    { id: "pricing", label: "pricing", group: "site", cell: "screen", note: "Plans and what each one meters.", tiles: [[640, 400], [640, 400]], sprite: [772, 0, 2], sheetCols: 2 },
    { id: "mcp", label: "mcp", group: "product", cell: "screen", note: "Spera inside ChatGPT, Claude and Cursor: build by asking, with permissions that cannot trade.", tiles: [[640, 400], [640, 400], [640, 400], [640, 400]], sprite: [908, 0, 3], sheetCols: 4 },
    { id: "learn-docs", label: "learn-docs", group: "product", cell: "screen", note: "Learn, docs, the handbook and Ask AI: the reading side of the product.", tiles: [[640, 400], [640, 400], [640, 400], [640, 400], [640, 400], [640, 400]], sprite: [1112, 0, 4], sheetCols: 6 },
    { id: "bts", label: "bts", group: "making", cell: "screen", note: "Behind the scenes: the chapter index, turning the lights on, and the name and the mark.", tiles: [[640, 400], [640, 400], [640, 400], [640, 400], [640, 400]], sprite: [1384, 0, 3], sheetCols: 5 },
    { id: "phone", label: "phone", group: "phone", cell: "phone", note: "The same pages on a phone: home, pricing, MCP, philosophy and docs, each laid out for one hand.", tiles: [[416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900], [416, 900]], sprite: [1588, 0, 16], sheetCols: 19 },
  ],
  links: [
    ["mark-studies", "home"],
    ["mark-studies", "bts"],
    ["home", "philosophy"],
    ["home", "pricing"],
    ["home", "mcp"],
    ["home", "phone"],
    ["philosophy", "bts"],
    ["mcp", "learn-docs"],
    ["pricing", "phone"],
    ["learn-docs", "phone"],
  ],
};

export const SPERA_ATLAS_CHAPTERS: AtlasChapter[] = [
  { id: "brand", label: "The mark", groups: ["brand"], note: "Studies on paper before the swallow settled into the mark." },
  { id: "site", label: "The site", groups: ["site"], note: "The landing page, the philosophy and pricing: what Spera promises, and why." },
  { id: "product", label: "Product", groups: ["product"], note: "MCP, docs and learning: where people build and find their way." },
  { id: "making", label: "Making of", groups: ["making"], note: "The behind-the-scenes chapters, written and drawn on the site itself." },
  { id: "phone", label: "On a phone", groups: ["phone"], note: "Every public page again at phone width." },
];
