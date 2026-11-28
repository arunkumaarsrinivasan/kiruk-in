"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ReadCursor } from "@/components/read/ReadCursor";
import "@/components/read/read.css";
import "./proto.css";
import type { ProtoPage } from "./types";

export const two = (n: number) => String(n).padStart(2, "0");
export const count = (n: number) => (n === 1 ? "1 page" : `${n} pages`);

/** "52 min" for a set of pages; empty when none of them has words to count. */
export function minutesOf(pages: ProtoPage[]): string {
  const n = pages.reduce((sum, p) => sum + (p.minutes ?? 0), 0);
  return n ? `${n} min` : "";
}

/** A page's small facts on one line: what it is, when, how long. */
export function facts(page: ProtoPage, { kind = true }: { kind?: boolean } = {}): string {
  // the essay's own meta already ends in its reading time
  const when = page.meta?.replace(/\s*·\s*\d+ min read$/, "");
  return [kind ? page.kind : "", when, page.minutes ? `${page.minutes} min` : ""].filter(Boolean).join(" · ");
}

/** The frame the real Read pages use: rail, then the page. The rail's content is the variant's. */
export function Shell({ variant, rail, children }: { variant: string; rail: ReactNode; children: ReactNode }) {
  return (
    <div className={`read rh rh--${variant}`}>
      <ReadCursor />
      <nav className="read-rail rh-rail" aria-label="Read">
        {rail}
      </nav>
      <div className="read-main">{children}</div>
    </div>
  );
}

export function Pic({ src, sizes, ratio = "3 / 2" }: { src?: string; sizes: string; ratio?: string }) {
  return (
    <span className="read-pic" style={{ aspectRatio: ratio }}>
      {src ? <Image src={src} alt="" fill sizes={sizes} /> : null}
    </span>
  );
}

/** A title that is the link, and reaches over its tile or row so the whole of it opens the page. */
export function Hit({ page, className }: { page: ProtoPage; className?: string }) {
  if (!page.href) return <span className={className}>{page.title}</span>;
  return (
    <Link href={page.href} className={`read-hit${className ? ` ${className}` : ""}`}>
      {page.title}
    </Link>
  );
}

/** One page as a line: title, its facts at the edge, the summary under it. */
export function Row({ page, kind = true }: { page: ProtoPage; kind?: boolean }) {
  return (
    <li className="rh-row">
      <h3 className="read-row__title rh-row__title">
        <Hit page={page} />
      </h3>
      <span className="rh-fact rh-row__fact">{facts(page, { kind })}</span>
      {page.summary ? (
        <p className="rh-sum rh-row__sum" title={page.summary}>
          {page.summary}
        </p>
      ) : null}
    </li>
  );
}
