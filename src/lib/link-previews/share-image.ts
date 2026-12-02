// A page's share image for its Open Graph and Twitter tags, read from the
// manifest the Link Previews tool saves (og-images.json). It never draws an
// image: a page with no saved file gets the site share card.
//
//   openGraph: { type, url, title, description, ...shareMedia(path) },
//   twitter: { card: "summary_large_image", title, description, images: [shareImage(path)] },
//
// A child segment's `openGraph` replaces the parent's, image included, so
// every page that sets one calls this itself.

import manifestJson from "../../../og-images.json";
import { SHARE_IMAGE } from "@/lib/site";
import type { Manifest } from "./types";

const manifest = manifestJson as unknown as Manifest;
const byPath = new Map(manifest.entries.map((entry) => [entry.path, entry]));

/** What the save endpoint writes (OUTPUT in ./server.ts). */
const SAVED = { width: 1200, height: 630, type: "image/jpeg", ext: "jpg" } as const;

export type ShareImage = { url: string; width: number; height: number; type: string; alt: string };

const clean = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

/** The page's saved share image, or the site share card when it has none. `metadataBase` makes the URL absolute. */
export function shareImage(path: string): ShareImage {
  const entry = byPath.get(clean(path));
  if (!entry?.version) return SHARE_IMAGE;
  return {
    url: `/og/${entry.id}.${SAVED.ext}?v=${entry.version}`,
    width: SAVED.width,
    height: SAVED.height,
    type: SAVED.type,
    alt: (entry.alt ?? entry.title).replace(/\s*\n\s*/g, " "),
  };
}

/** The `images` (and `videos`, when the page has one) of a page's `openGraph`. */
export function shareMedia(path: string) {
  const video = byPath.get(clean(path))?.video;
  return {
    images: [shareImage(path)],
    ...(video
      ? {
          videos: [
            {
              url: `${video.src.replace(/^public/, "")}${video.version ? `?v=${video.version}` : ""}`,
              type: video.type,
              width: video.width,
              height: video.height,
            },
          ],
        }
      : {}),
  };
}
