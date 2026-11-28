// Link Previews, source: serves one image from og/sources, which the site does
// not otherwise serve, so the tool can draw it. Development only (`*.dev.ts`
// is compiled by `next dev` alone).

import { existsSync, readFileSync } from "node:fs";
import { abs, localOnly, refuse, SOURCES_DIR } from "@/lib/link-previews/server";

export const dynamic = "force-dynamic";

const FILE = /^[a-z0-9-]+\.(png|jpe?g|webp)$/;
const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

export function GET(request: Request) {
  try {
    localOnly(request);
    const file = new URL(request.url).searchParams.get("file") ?? "";
    const path = abs(SOURCES_DIR, file);
    if (!FILE.test(file) || !existsSync(path)) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(readFileSync(path)), {
      headers: {
        "Content-Type": TYPES[file.split(".").pop() ?? ""] ?? "application/octet-stream",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (error) {
    return refuse(error, "The image could not be read.");
  }
}
