"use client";

/**
 * Where the text of a Read page stops: the page to read next, right under the
 * last line, before whatever else the page keeps at its foot (sources, who
 * links here, the lineage dial). Its picture waits in a pupil, as on the dial.
 * It is outside the page's body, so it is never counted, cued or narrated.
 */

import Link from "next/link";
import type { EyeNext } from "./EyeRead";
import { useEra } from "./util";

const small = (src: string) => (src.startsWith("/") && !src.endsWith(".svg") ? `/_next/image?url=${encodeURIComponent(src)}&w=384&q=75` : src);

export function PageEnd({ next }: { next: EyeNext }) {
  const era = useEra();
  const picture = next.image ? small(next.image) : `/eye/posters/${era}-wide.avif`;
  return (
    <nav className="rr-next" aria-label="Read next">
      <span className="rr-next__pupil" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- already asked of the image optimiser, at the pupil's size */}
        <img src={picture} alt="" width={144} height={144} loading="lazy" decoding="async" />
      </span>
      <div>
        <p className="rr-next__kick">Next{next.shelf ? `, in ${next.shelf}` : ""}</p>
        <p className="rr-next__title">
          <Link href={next.href}>{next.title}</Link>
        </p>
        {next.summary ? <p className="rr-next__sum">{next.summary}</p> : null}
        {next.minutes ? <p className="rr-next__fact">{next.minutes} min read</p> : null}
      </div>
      <p className="rr-next__all">
        <Link href="/notebook">All of Read</Link>
      </p>
    </nav>
  );
}
