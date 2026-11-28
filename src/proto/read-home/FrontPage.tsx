"use client";

/**
 * PROTO read-home · Front page. Axis: importance. One piece to start with,
 * three to go to next, then every shelf in the same short form (four rows,
 * the rest behind one line), so the page is two screens, not six.
 */

import Link from "next/link";
import { Hit, Pic, Row, Shell, count, facts, minutesOf, two } from "./shared";
import type { ProtoPage, VariantProps } from "./types";

/** Curated by hand: the piece a first visitor should open. */
const START = "/making/loader-eye";
const THEN: { href: string; why: string }[] = [
  { href: "/notebook/variation-keeps-me-alive", why: "The person" },
  { href: "/work/spera-platform/read", why: "The work" },
  { href: "/skills/eye-loader-system", why: "The rules" },
];
/** Rows a shelf shows before the rest folds away. */
const TOP = 4;

export function FrontPage({ shelves, pages }: VariantProps) {
  const linked = pages.filter((p) => p.href);
  const byHref = new Map(linked.map((p) => [p.href as string, p]));
  const lead = byHref.get(START) ?? linked.find((p) => p.image) ?? linked[0];
  const then = THEN.map((t) => ({ why: t.why, page: byHref.get(t.href) })).filter((t): t is { why: string; page: ProtoPage } => Boolean(t.page));
  const total = shelves.reduce((n, s) => n + s.count, 0);

  return (
    <Shell
      variant="front"
      rail={
        <>
          <div className="read-rail__group" role="group" aria-label="Read">
            <ul>
              <li>
                <Link href="/notebook" aria-current="page">
                  <span>Read</span>
                </Link>
              </li>
            </ul>
          </div>
          <div className="read-rail__group" role="group" aria-label="Shelves">
            <ul>
              <li>
                <a href="#start">
                  <span>Start here</span>
                </a>
              </li>
              {shelves.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>
                    <span>{s.title}</span>
                    <span className="read-rail__n">{s.count}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </>
      }
    >
      <header>
        <p className="read-kicker rh-label">Kiruk · {count(total)} to read</p>
        <h1 className="read-title">Read</h1>
        <p className="read-pitch">What I think, how this site was made, the work in words, and the rules I build with.</p>
      </header>

      {lead ? (
        <section className="rh-start" aria-labelledby="start">
          <h2 id="start" className="read-label rh-label">
            Start here
          </h2>
          <article className="rh-lead">
            <Pic src={lead.image} sizes="(min-width: 60rem) 34rem, 100vw" ratio="16 / 10" />
            <div>
              <p className="rh-fact">{facts(lead)}</p>
              <h3 className="rh-lead__title">
                <Hit page={lead} />
              </h3>
              {lead.summary ? <p className="rh-sum rh-lead__sum">{lead.summary}</p> : null}
              <span className="rh-go" aria-hidden>
                Read it →
              </span>
            </div>
          </article>

          <ul className="rh-then" aria-label="Then">
            {then.map(({ why, page }) => (
              <li key={page.href}>
                <p className="read-label rh-label">{why}</p>
                <h3 className="rh-then__title">
                  <Hit page={page} />
                </h3>
                {page.stat ? (
                  <p className="rh-then__stat">
                    <b>{page.stat.value}</b> {page.stat.label}
                  </p>
                ) : null}
                {page.summary ? (
                  <p className="rh-sum rh-then__sum" title={page.summary}>
                    {page.summary}
                  </p>
                ) : null}
                <p className="rh-fact">{facts(page, { kind: false }) || page.kind}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {shelves.map((s, i) => {
        const own = pages.filter((p) => p.shelf === s.id);
        const top = own.slice(0, TOP);
        const rest = own.slice(TOP);
        const time = minutesOf(own);
        return (
          <section key={s.id} className="rh-shelf" aria-labelledby={s.id}>
            <header className="rh-shelf__head">
              <p className="read-kicker rh-label">
                {two(i + 1)} · {s.kind}
              </p>
              <h2 id={s.id} className="read-shelf__title">
                {s.title}
              </h2>
              <p className="rh-sum rh-shelf__blurb">{s.blurb}</p>
              <p className="rh-fact rh-shelf__fact">
                {count(s.count)}
                {time ? ` · ${time}` : ""}
                {s.href ? (
                  <>
                    {" · "}
                    <Link href={s.href}>{s.hrefLabel}</Link>
                  </>
                ) : null}
              </p>
            </header>
            <div>
              <ol className="rh-rows">
                {top.map((p) => (
                  <Row key={p.title} page={p} kind={p.kind !== s.kind} />
                ))}
              </ol>
              {rest.length ? (
                <details className="rh-more">
                  <summary>
                    {rest.length} more on {s.title}
                  </summary>
                  <ol className="rh-rows">
                    {rest.map((p) => (
                      <Row key={p.title} page={p} kind={p.kind !== s.kind} />
                    ))}
                  </ol>
                </details>
              ) : null}
            </div>
          </section>
        );
      })}
    </Shell>
  );
}
