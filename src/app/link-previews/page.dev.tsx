// The Link Previews tool: where each public page's share image is adjusted and
// saved. Development only: `*.dev.tsx` is a page extension only `next dev`
// looks for (next.config.ts), so the page and its endpoints are absent from a
// production build. Never linked, never in the sitemap.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Tool, type FileSizes } from "@/components/link-previews/Tool";
import { fileBytes, imageFile, listSources, readManifest, REGISTRY_PATH } from "@/lib/link-previews/server";

export const metadata: Metadata = {
  title: { absolute: "Link Previews" },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function LinkPreviewsPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const manifest = readManifest();
  const files: FileSizes = Object.fromEntries(
    manifest.entries.map((entry) => [
      entry.id,
      { image: fileBytes(imageFile(entry.id)), video: entry.video ? fileBytes(entry.video.src) : null },
    ]),
  );
  return <Tool manifest={manifest} files={files} sources={listSources()} registryPath={REGISTRY_PATH} />;
}
