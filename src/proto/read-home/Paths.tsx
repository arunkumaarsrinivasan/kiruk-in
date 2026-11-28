"use client";

/**
 * PROTO read-home · Paths. Axis: sequence. The page is organised by what the
 * reader came for, not by where the writing is filed: five paths, each a
 * numbered order to read in, with the time it takes. What is on no path is
 * still listed at the end.
 */

import Link from "next/link";
import { Hit, Pic, Shell, count, facts, minutesOf, two } from "./shared";
import type { ProtoPage, VariantProps } from "./types";

/** Written by hand: a path is an order, and an order is an opinion. */
const PATHS: { id: string; title: string; promise: string; steps: string[] }[] = [
  {
    id: "eye",
    title: "How the eye was made",
    promise: "The site's front door, from a photograph of my own eye to a 3D eye that changes era by blinking.",
    steps: ["/making/loader-eye", "/making/real-eye-photo", "/making/grid-measure", "/making/glsl-eye", "/making/page-is-the-light", "/making/blink-cut", "/making/worker-host"],
  },
  {
    id: "wrong",
    title: "What went wrong on the way",
    promise: "The rounds that lost, and the rules each one left behind.",
    steps: ["/making/opening-rounds", "/making/loader-words", "/making/1970-as-ascii", "/making/no-words", "/making/whole-face", "/making/one-person", "/making/calm"],
  },
  {
    id: "shipped",
    title: "What I shipped",
    promise: "Three places I worked, each led by the number it changed.",
    steps: ["/work/spera-platform/read", "/work/hp-print-ai/read", "/work/square-bridge/read"],
  },
  {
    id: "person",
    title: "Who I am",
    promise: "How I think, where I have been, and how I work day to day.",
    steps: ["/notebook/variation-keeps-me-alive", "/practice/experience", "/practice/how-i-work"],
  },
  {
    id: "rules",
    title: "The rules I build with",
    promise: "The written skills an agent reads before it touches the eye. Start at the hub.",
    steps: ["/skills/eye-loader-system", "/skills/eye-ideation", "/skills/eye-interaction", "/skills/eye-verification"],
  },
];

export function Paths({ shelves, pages }: VariantProps) {
  const byHref = new Map(pages.filter((p) => p.href).map((p) => [p.href as string, p]));
  const paths = PATHS.map((path) => ({ ...path, pages: path.steps.map((h) => byHref.get(h)).filter((p): p is ProtoPage => Boolean(p)) })).filter((p) => p.pages.length);
  const walked = new Set(paths.flatMap((p) => p.pages.map((s) => s.href)));
  const rest = pages.filter((p) => !walked.has(p.href));
  const total = pages.length;

  return (
    <Shell
      variant="paths"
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
          {/* deep: on a phone the masthead's own list of paths is right below, so the rail drops its copy */}
          <div className="read-rail__group read-rail__group--deep" role="group" aria-label="Paths">
            <p className="read-label read-rail__title rh-label">Paths</p>
            <ul>
              {paths.map((p, i) => (
                <li key={p.id}>
                  <a href={`#${p.id}`}>
                    <span>{p.title}</span>
                    <span className="read-rail__n">{two(i + 1)}</span>
                  </a>
                </li>
              ))}
              <li>
                <a href="#rest">
                  <span>Everything else</span>
                  <span className="read-rail__n">{rest.length}</span>
                </a>
              </li>
            </ul>
          </div>
        </>
      }
    >
      <header>
        <p className="read-kicker rh-label">Kiruk · {count(total)} to read</p>
        <h1 className="read-title">Read</h1>
        <p className="read-pitch">Pick what you came for. Each path is an order to read in, and says how long it takes.</p>

        <ol className="rh-ask">
          {paths.map((p, i) => (
            <li key={p.id}>
              <span className="rh-ask__n">{two(i + 1)}</span>
              <a className="rh-ask__q read-hit" href={`#${p.id}`}>
                {p.title}
              </a>
              <span className="rh-fact rh-ask__fact">
                {count(p.pages.length)}
                {minutesOf(p.pages) ? ` · ${minutesOf(p.pages)}` : ""}
              </span>
            </li>
          ))}
        </ol>
      </header>

      {paths.map((path, i) => {
        const [first, ...others] = path.pages;
        return (
          <section key={path.id} className="rh-path" aria-labelledby={path.id}>
            <header className="rh-path__head">
              <p className="read-kicker rh-label">
                Path {two(i + 1)} · {count(path.pages.length)}
                {minutesOf(path.pages) ? ` · ${minutesOf(path.pages)}` : ""}
              </p>
              <h2 id={path.id} className="read-shelf__title">
                {path.title}
              </h2>
              <p className="rh-sum rh-path__promise">{path.promise}</p>
            </header>

            <ol className="rh-steps">
              <li className="rh-step rh-step--first">
                <span className="rh-step__n">01</span>
                <div>
                  <p className="read-label rh-label">Start</p>
                  <h3 className="rh-step__title">
                    <Hit page={first} />
                  </h3>
                  {first.stat ? (
                    <p className="rh-then__stat">
                      <b>{first.stat.value}</b> {first.stat.label}
                    </p>
                  ) : null}
                  {first.summary ? <p className="rh-sum">{first.summary}</p> : null}
                  <p className="rh-fact">{facts(first)}</p>
                </div>
                {first.image ? <Pic src={first.image} sizes="16rem" ratio="3 / 2" /> : null}
              </li>
              {others.map((p, j) => (
                <li key={p.href} className="rh-step">
                  <span className="rh-step__n">{two(j + 2)}</span>
                  <div>
                    <h3 className="read-row__title rh-row__title">
                      <Hit page={p} />
                    </h3>
                    {p.summary ? (
                      <p className="rh-sum rh-row__sum" title={p.summary}>
                        {p.stat ? `${p.stat.value} ${p.stat.label}. ` : ""}
                        {p.summary}
                      </p>
                    ) : null}
                  </div>
                  <span className="rh-fact rh-row__fact">{facts(p)}</span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}

      {rest.length ? (
        <section className="rh-path" aria-labelledby="rest">
          <header className="rh-path__head">
            <p className="read-kicker rh-label">On no path · {count(rest.length)}</p>
            <h2 id="rest" className="read-shelf__title">
              Everything else
            </h2>
          </header>
          <dl className="read-index">
            {shelves.map((s) => {
              const own = rest.filter((p) => p.shelf === s.id);
              if (!own.length) return null;
              return (
                <div key={s.id} style={{ display: "contents" }}>
                  <dt className="read-label rh-label">{s.title}</dt>
                  <dd>
                    <ul className="read-links">
                      {own.map((p) => (
                        <li key={p.title} title={p.summary}>
                          {p.href ? <Link href={p.href}>{p.title}</Link> : <span>{p.title}</span>}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ) : null}
    </Shell>
  );
}
