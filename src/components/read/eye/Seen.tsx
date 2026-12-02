/**
 * "Seen from", at the foot of a page: each page whose words link here, and the
 * sentence they do it in, with the link's own words in the accent. The other
 * half of a link preview: the preview shows where a link goes, this shows
 * where a page is mentioned.
 */

import Link from "next/link";
import type { SeenFrom } from "@/lib/content/making/seen";
import "./notes.css";

export function Seen({ from }: { from: SeenFrom[] }) {
  if (!from.length) return null;
  return (
    <section className="rs" aria-labelledby="rs-h">
      <h2 id="rs-h" className="mk-label rs-h">
        Seen from
      </h2>
      <ol className="rs-list">
        {from.map((s) => {
          const at = s.sentence.indexOf(s.phrase);
          return (
            <li key={s.href}>
              <p className="rs-kind">
                {s.kindLabel} · {s.made}
              </p>
              <Link href={s.href} className="rs-title">
                {s.title}
              </Link>
              <p className="rs-line">
                {at < 0 ? (
                  s.sentence
                ) : (
                  <>
                    {s.sentence.slice(0, at)}
                    <b>{s.phrase}</b>
                    {s.sentence.slice(at + s.phrase.length)}
                  </>
                )}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
