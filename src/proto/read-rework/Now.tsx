"use client";

/** Baseline: today's frame (ReadShell's rail + the shared page head of practice and skill pages), unchanged. */

import { ReadShell, type RailGroup } from "@/components/read/ReadShell";
import type { VariantProps } from "./types";

export function Now({ doc, rail }: VariantProps & { rail: RailGroup[] }) {
  return (
    <ReadShell rail={rail}>
      <article className="read-article">
        <header className="read-page-head">
          <p className="read-kicker">
            {doc.page.shelfTitle} · {doc.page.kind}
          </p>
          <h1 className="read-page-title">{doc.page.title}</h1>
          {doc.lede ? <p className="read-page-lede">{doc.lede}</p> : null}
          <ul className="read-meta">
            {doc.facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </header>
        <div className={doc.page.shelf === "skills" ? "read-skill" : undefined}>{doc.body}</div>
      </article>
    </ReadShell>
  );
}
