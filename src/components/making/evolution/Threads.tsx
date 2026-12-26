"use client";

/**
 * What kept coming back: the few ideas that run through every version, each a
 * string with its moments on it, all on one run of time. A moment is a link, to
 * the page about it or to its place on this page. The rows are written in the
 * article ("thread | date | words | href | link words; ...") so its words stay
 * with its words.
 */

import Link from "next/link";
import { useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import "./evolution.css";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function Threads({ rows }: { rows: string }) {
  const { names, all } = useMemo(() => {
    const list = rows
      .split(";")
      .map((r) => r.trim())
      .filter(Boolean)
      .map((r) => {
        const [thread, date, words, href, label] = r.split("|").map((p) => p.trim());
        return { thread, date, words, href, label };
      });
    const names = [...new Set(list.map((m) => m.thread))];
    return { names, all: list.sort((a, b) => a.date.localeCompare(b.date)) };
  }, [rows]);
  const [on, setOn] = useState(0);
  const touch = useRef(false);
  const before = useRef(0);

  /** The nearest moment to the pointer: across counts, and so does which string it is on. */
  const reach = (e: PointerEvent<HTMLElement>) => {
    touch.current = e.pointerType !== "mouse";
    if (e.type === "pointerdown") before.current = on;
    let best = on;
    let least = Infinity;
    e.currentTarget.querySelectorAll<HTMLElement>("[data-m]").forEach((el) => {
      const r = el.getBoundingClientRect();
      const far = Math.hypot(e.clientX - (r.left + r.width / 2), (e.clientY - (r.top + r.height / 2)) * 1.6);
      if (far < least) [best, least] = [Number(el.dataset.m), far];
    });
    setOn(best);
  };
  // a finger's first press shows the moment, the second follows it
  const press = (i: number) => (e: MouseEvent) => {
    if (touch.current && i !== before.current) e.preventDefault();
    setOn(i);
  };

  const here = all[on];
  return (
    <div className="rf ev ev-threads" data-rr-skip>
      <div className="ev-threads__field" onPointerMove={reach} onPointerDown={reach} style={{ "--n": all.length } as CSSProperties}>
        {names.map((name) => {
          const at = all.flatMap((m, i) => (m.thread === name ? [i] : []));
          return (
            <div key={name} className="ev-thread" data-on={here.thread === name || undefined}>
              <span className="ev-thread__name">{name}</span>
              <div className="ev-thread__line" style={{ "--a": at[0], "--b": at.at(-1) } as CSSProperties}>
                {at.map((i) => {
                  const m = all[i];
                  const to = { "data-m": i, "data-on": i === on || undefined, style: { "--i": i } as CSSProperties, onClick: press(i), onFocus: () => setOn(i), "aria-label": `${day.format(new Date(m.date))}: ${m.words} ${m.label}` };
                  return m.href.startsWith("#") ? <a key={i} href={m.href} {...to} /> : <Link key={i} href={m.href} {...to} />;
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="ev-threads__read" aria-hidden="true">
        {all.map((m, i) => (
          <p key={i} data-on={i === on || undefined}>
            <span className="ev-when">{day.format(new Date(m.date))}</span> {m.words} <span className="ev-go">{m.label}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
