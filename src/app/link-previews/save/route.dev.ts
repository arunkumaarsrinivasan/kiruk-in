// Link Previews, save: writes a page's image to public/og/<id>.jpg and its entry
// to og-images.json. Development only (`*.dev.ts` is compiled by `next dev` alone).

import sharp from "sharp";
import { definitionHash } from "@/lib/link-previews/hash";
import { fitsFrame, OUT } from "@/lib/link-previews/save-method";
import {
  abs,
  checkColor,
  checkEntry,
  checkTemplate,
  ensureOutDir,
  guard,
  imageFile,
  inQueue,
  MIB,
  OUTPUT,
  parseJson,
  pngSize,
  readBody,
  readManifest,
  refuse,
  Refusal,
  reply,
  sha12,
  writeAtomic,
  writeManifest,
} from "@/lib/link-previews/server";
import { isSingle, type Entry } from "@/lib/link-previews/types";

export const dynamic = "force-dynamic";

const PREFIX = "data:image/png;base64,";

export function GET() {
  return reply({ error: "POST only." }, 403);
}

export async function POST(request: Request) {
  try {
    guard(request);
    const body = parseJson(await readBody(request, 10 * MIB, () => "The image is too large to save."));
    const entry = checkEntry(body.entry);
    const template = checkTemplate(body.template);
    const color = checkColor(body.color);

    const asIs =
      entry.layout === "image-only" && isSingle(entry.image) && (entry.image.zoom === undefined || entry.image.zoom === 1);
    const wrongSize = asIs
      ? "The PNG must have the frame’s shape (1200:630, within 1%) and be at most 2400×1260."
      : "The PNG must be exactly 2400×1260.";
    if (typeof body.png !== "string" || !body.png.startsWith(PREFIX)) throw new Refusal(400, wrongSize);
    const png = Buffer.from(body.png.slice(PREFIX.length), "base64");
    const size = pngSize(png);
    const sized =
      size && (asIs ? fitsFrame(size.width, size.height) : size.width === OUT.width && size.height === OUT.height);
    if (!sized) throw new Refusal(400, wrongSize);

    // The capture is the skill's 2400×1260 PNG; what is served is set by OUTPUT.
    const image =
      OUTPUT.format === "png"
        ? png
        : await sharp(png)
            .resize({ width: OUTPUT.width, withoutEnlargement: true })
            .flatten({ background: "#000000" })
            .jpeg({ quality: OUTPUT.quality, chromaSubsampling: "4:4:4", mozjpeg: true })
            .toBuffer();

    return await inQueue(() => {
      const manifest = readManifest();
      if (manifest.entries.some((other) => other.path === entry.path && other.id !== entry.id)) {
        throw new Refusal(409, `Another page already uses ${entry.path}.`);
      }
      manifest.system.template = template;
      if (color) manifest.system.color = color;

      const at = manifest.entries.findIndex((other) => other.id === entry.id);
      const video = at >= 0 ? manifest.entries[at].video : undefined;
      const saved: Entry = {
        ...entry,
        version: sha12(image),
        savedHash: definitionHash(entry, manifest.system, template),
        ...(video ? { video } : {}),
      };
      if (at >= 0) manifest.entries[at] = saved;
      else manifest.entries.push(saved);

      ensureOutDir();
      writeAtomic(abs(imageFile(entry.id)), image);
      writeManifest(manifest);
      return reply({ entry: saved, file: imageFile(entry.id), bytes: image.length });
    });
  } catch (error) {
    return refuse(error, "The image could not be saved. Your draft is still here; try again.");
  }
}
