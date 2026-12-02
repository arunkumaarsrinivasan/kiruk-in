// Link Previews, video: adds, replaces or removes a page's optional MP4 at
// public/og/<id>.mp4. Messages plays it from og:video; every other app shows
// the image. Development only (`*.dev.ts` is compiled by `next dev` alone).

import {
  abs,
  ensureOutDir,
  guard,
  inQueue,
  isMp4,
  megabytes,
  MIB,
  parseJson,
  readBody,
  readManifest,
  refuse,
  Refusal,
  reply,
  sha12,
  videoFile,
  writeAtomic,
  writeManifest,
} from "@/lib/link-previews/server";
import { ID_RULE, type EntryVideo } from "@/lib/link-previews/types";

export const dynamic = "force-dynamic";

const LIMIT = 8 * MIB;

export function GET() {
  return reply({ error: "POST only." }, 403);
}

function checkId(id: unknown): string {
  if (typeof id !== "string" || id.length > 64 || !ID_RULE.test(id)) throw new Refusal(400, "Choose a page.");
  return id;
}

function pixels(value: string | null, side: "width" | "height"): number {
  const n = Number(value);
  if (!value || !Number.isInteger(n) || n < 1 || n > 8192) throw new Refusal(400, `Send the video's ${side} in pixels.`);
  return n;
}

export async function POST(request: Request) {
  try {
    guard(request, ["application/json", "video/mp4"]);
    const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();

    if (type === "application/json") {
      const body = parseJson(await readBody(request, 4 * 1024, () => "Send a video, or { id, remove: true }."));
      if (body.remove !== true) throw new Refusal(400, "Send a video, or { id, remove: true }.");
      const id = checkId(body.id);
      return await inQueue(() => {
        const manifest = readManifest();
        const entry = manifest.entries.find((other) => other.id === id);
        if (!entry) throw new Refusal(404, `No page has the id ${id}.`);
        const kept = entry.video?.src;
        delete entry.video;
        writeManifest(manifest);
        return reply(kept ? { kept } : {});
      });
    }

    const params = new URL(request.url).searchParams;
    const id = checkId(params.get("id"));
    const width = pixels(params.get("width"), "width");
    const height = pixels(params.get("height"), "height");
    const bytes = await readBody(request, LIMIT, (size) =>
      size ? `Videos can be up to 8.4 MB. This one is ${megabytes(size)}.` : "Videos can be up to 8.4 MB.",
    );
    if (bytes.length === 0) throw new Refusal(400, "Nothing was sent.");
    if (!isMp4(bytes)) throw new Refusal(415, "That isn’t an MP4 video.");

    return await inQueue(() => {
      const manifest = readManifest();
      const entry = manifest.entries.find((other) => other.id === id);
      if (!entry) throw new Refusal(404, `No page has the id ${id}. Save the page's image first.`);
      const src = videoFile(id);
      if (manifest.entries.some((other) => other.id !== id && other.video?.src === src)) {
        throw new Refusal(409, `Another page already uses ${src}.`);
      }
      const video: EntryVideo = { src, type: "video/mp4", width, height, version: sha12(bytes) };
      entry.video = video;
      ensureOutDir();
      writeAtomic(abs(src), bytes);
      writeManifest(manifest);
      return reply({ video, bytes: bytes.length });
    });
  } catch (error) {
    return refuse(error, "The video could not be saved. Try again.");
  }
}
