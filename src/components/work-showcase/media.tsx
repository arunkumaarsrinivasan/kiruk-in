import Image from "next/image";
import type { ReactNode } from "react";
import { SB_ATLAS, SB_ATLAS_CHAPTERS } from "@/data/square-bridge-atlas";
import { SB_SKETCHES, type SketchPage } from "@/data/square-bridge-media";
import { SPERA_ATLAS, SPERA_ATLAS_CHAPTERS } from "@/data/spera-atlas";
import { Atlas } from "./atlas/Atlas";
import "./media.css";

/*
 * Real material on a case page: prose, recordings and source pictures.
 * None of it sits in the era's picture slot, so no shader or tint goes over
 * it. The era styles the page around the work, never the work.
 *
 *   <Part title="The problem">A paragraph or two.</Part>
 *   <Wall label="Process" of="square-bridge" note="…"> <Clip …>caption</Clip> </Wall>
 *   <FileAtlas of="square-bridge" />   a whole design file as clusters of tiles
 */

/** A titled stretch of prose between the pictures. */
export function Part({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="wm-part" aria-label={title}>
      <p className="ws-eyebrow">{title}</p>
      <div className="wm-part__text">{children}</div>
    </section>
  );
}

const WALLS: Record<string, SketchPage[]> = {
  "square-bridge": SB_SKETCHES,
};

/**
 * The process wall: whatever recordings are passed in, then the project's
 * source pages, each opening at full size. On the reading page the same
 * pages follow as the gallery, so the grid stays off there (media.css).
 */
export function Wall({ label = "Process", of, note, children }: { label?: string; of: string; note?: string; children?: ReactNode }) {
  const pages = WALLS[of] ?? [];
  return (
    <section className="wm-wall" aria-label={label}>
      <p className="ws-eyebrow">{label}</p>
      {note ? <p className="wm-wall__note">{note}</p> : null}
      {children}
      {pages.length ? (
        <ol className="wm-wall__grid">
          {pages.map((page) => (
            <li key={page.src}>
              <figure>
                <a href={page.src} target="_blank" rel="noopener noreferrer" aria-label={`Open at full size: ${page.caption}`}>
                  <Image
                    src={page.src}
                    alt={page.alt}
                    width={page.width}
                    height={page.height}
                    sizes="(max-width: 40rem) 72vw, (max-width: 64rem) 34vw, 264px"
                  />
                </a>
                <figcaption className="wm-cap">{page.caption}</figcaption>
              </figure>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

const ATLASES = {
  "square-bridge": {
    data: SB_ATLAS,
    chapters: SB_ATLAS_CHAPTERS,
    label: "The Square Bridge Figma file, every frame on its reference page",
    summary: "Every frame on the file's reference page, from notebook sketches to the three products. Choose a cluster to go in.",
  },
  spera: {
    data: SPERA_ATLAS,
    chapters: SPERA_ATLAS_CHAPTERS,
    label: "Spera, every public page of spera.bot and the studies for its mark",
    summary: "The pencil studies for the mark and every public page of spera.bot, desktop and phone. Choose a cluster to go in.",
  },
} as const;

/** A project's whole design file as an atlas of tiles (atlas/Atlas.tsx). */
export function FileAtlas({ of }: { of: keyof typeof ATLASES }) {
  const atlas = ATLASES[of];
  return atlas ? <Atlas data={atlas.data} chapters={atlas.chapters} label={atlas.label} summary={atlas.summary} /> : null;
}
