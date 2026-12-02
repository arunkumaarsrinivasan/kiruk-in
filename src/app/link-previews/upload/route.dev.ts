// Link Previews, upload: puts one of the person's own images into og/sources.
// Development only (`*.dev.ts` is compiled by `next dev` alone).

import { randomBytes } from "node:crypto";
import { linkSync, mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import {
  abs,
  guard,
  imageKind,
  MIB,
  parseJson,
  readBody,
  refuse,
  Refusal,
  reply,
  SOURCES_DIR,
} from "@/lib/link-previews/server";

export const dynamic = "force-dynamic";

const LIMIT = 10 * MIB;
const TOO_LARGE = "Images can be up to 10 MB.";

export function GET() {
  return reply({ error: "POST only." }, 403);
}

/** Lowercase kebab-case from the file's name, at most 60 characters. */
function sourceName(name: string): string {
  const base = name
    .replace(/\.[^.]*$/, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return base || "image";
}

export async function POST(request: Request) {
  try {
    guard(request);
    const body = parseJson(await readBody(request, Math.ceil((LIMIT * 4) / 3) + 64 * 1024, () => TOO_LARGE));
    const { name, data } = body;
    if (typeof name !== "string" || name.length > 200 || typeof data !== "string") {
      throw new Refusal(400, "Upload a PNG, JPEG or WebP image.");
    }
    const bytes = Buffer.from(data.slice(data.indexOf(",") + 1), "base64");
    if (bytes.length > LIMIT) throw new Refusal(413, TOO_LARGE);
    const kind = imageKind(bytes);
    if (!kind) throw new Refusal(415, "Upload a PNG, JPEG or WebP image.");

    mkdirSync(abs(SOURCES_DIR), { recursive: true });
    const base = sourceName(name);
    const temp = abs(SOURCES_DIR, `.${randomBytes(6).toString("hex")}.tmp`);
    writeFileSync(temp, bytes);
    try {
      // A hard link fails when the name exists, so nothing is ever overwritten.
      for (let n = 1; n <= 999; n++) {
        const file = `${base}${n === 1 ? "" : `-${n}`}.${kind}`;
        try {
          linkSync(temp, abs(SOURCES_DIR, file));
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === "EEXIST") continue;
          throw error;
        }
        return reply({ source: { src: `${SOURCES_DIR}/${file}`, label: file, folder: SOURCES_DIR } });
      }
      throw new Refusal(409, "Too many files with this name.");
    } finally {
      unlinkSync(temp);
    }
  } catch (error) {
    return refuse(error, "The image could not be uploaded. Try again.");
  }
}
