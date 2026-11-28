/**
 * The wheel's drawing. A pure function of the resolved params, the pages and
 * (when it is live) where the reader has turned it: no chance, no clock, no
 * state. Angles are degrees clockwise from the mark at three o'clock; the
 * canvas is 1600 × 1000 with the wheel in its middle.
 *
 * The lab (/lab/wheel) draws it still. The Read wheel draws the same thing live: it hands
 * in `live`, and the wheel turns, takes the pointer and sinks what a search
 * set aside.
 *
 * THE RULES (fixed here; they are what make every variation the same idea):
 *  1. One index, fixed on the frame at three o'clock. The wheel turns to it.
 *  2. Order runs clockwise, and the wheel always rests on a card.
 *  3. Names are lettered along the radius, so they read level only at the
 *     mark; numerals away from the mark stand upright.
 *  4. Flat ink only: no gradient, shadow or glow. Two inks on the ground.
 *  5. The second ink is kept for the reference: the index, the card in hand,
 *     its shelf, and the OUT guide it leaves behind.
 *  6. A card leaves along its own radius, rigid: it never scales.
 *  7. What is fixed is drawn solid; what was moved or chosen may be dashed.
 */

import type { ReactNode } from "react";
import type { WheelPage, WheelShelf } from "@/lib/content/read/wheel";
import { Disc } from "./WheelParts";
import "./wheel.css";

/** A look for the wheel: every knob of the wheel lab (/lab/wheel), resolved to a value. */
export type WheelLook = Record<string, number | string | boolean>;

export interface WheelLive {
  /** Where the wheel is turned to: a card's index, with a fraction while it is between two. */
  turn: number;
  /** The card shown in the middle and at the side, when it is not the one at the mark (one being pointed at). */
  show?: number;
  /** Cards a search set aside. */
  off?: boolean[];
  onPick?: (i: number) => void;
  onPeek?: (i: number | null) => void;
  onOpen?: (i: number) => void;
}

const CX = 800;
const CY = 500;
const INK = "currentColor";
const ACCENT = "var(--read-accent)";
const GROUND = "var(--bg-main)";
const two = (n: number) => String(n).padStart(2, "0");
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rad = (deg: number) => (deg * Math.PI) / 180;
/** A point at radius r on a bearing. Rounded, so the server and the browser print the same number. */
const at = (r: number, deg: number): [number, number] => [Math.round((CX + r * Math.cos(rad(deg))) * 10) / 10, Math.round((CY + r * Math.sin(rad(deg))) * 10) / 10];
const pt = (r: number, deg: number) => at(r, deg).join(" ");
const arc = (r: number, a0: number, a1: number, clockwise = true) =>
  `M${pt(r, clockwise ? a0 : a1)}A${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${clockwise ? 1 : 0} ${pt(r, clockwise ? a1 : a0)}`;
/** The ring sector a paper wheel's window is cut as: two radii, two arcs. */
const sector = (r0: number, r1: number, a0: number, a1: number) =>
  `M${pt(r0, a0)}L${pt(r1, a0)}A${r1} ${r1} 0 0 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 0 0 ${pt(r0, a0)}Z`;
/** How far a card leans from the one at the mark, by how many cards away it is: its neighbours part to let it through. */
const lean = (k: number) => (k <= 1 ? k : k <= 2 ? lerp(1, 0.6, k - 1) : k <= 3 ? lerp(0.6, 0.3, k - 2) : k <= 4 ? lerp(0.3, 0, k - 3) : 0);

export function WheelArt({ params, shelves, pages, live }: { params: WheelLook; shelves: WheelShelf[]; pages: WheelPage[]; live?: WheelLive }) {
  const num = (id: string) => params[id] as number;
  const str = (id: string) => params[id] as string;
  const on = (id: string) => params[id] as boolean;
  const mode = str("mode");
  const n = pages.length;
  /** Where the wheel is turned to, and the card that is therefore at the mark. */
  const turn = live ? clamp(live.turn, 0, n - 1) : clamp(num("pick"), 1, n) - 1;
  const sel = Math.round(turn);
  const page = pages[sel];
  const shown = live?.show ?? sel;
  const face = pages[shown];

  // ---------- where everything stands ----------
  const R = num("size") * 10;
  const L = (num("card") / 100) * R;
  const pull = (num("pull") / 100) * R;
  const inner = R - L;
  const every = Number(str("every"));

  const slots: number[] = [];
  const guides: { slot: number; title: string; count: number; id: string; main: boolean; pos: number; first: number; last: number }[] = [];
  let slot = 0;
  let sub = 0;
  pages.forEach((p, i) => {
    const prev = pages[i - 1];
    if (!prev || prev.shelf !== p.shelf) {
      if (prev) slot += num("shelfGap");
      const s = shelves.find((x) => x.id === p.shelf);
      guides.push({ slot: slot - 0.5 - num("shelfGap") * 0.3, title: s?.title ?? p.shelf, count: s?.count ?? 0, id: p.shelf, main: true, pos: 0, first: i, last: i });
      sub = 0;
    } else if (prev.kind !== p.kind) {
      slot += num("kindGap");
      sub += 1;
      // a sub-guide takes the next tab position, stepping across and repeating
      guides.push({ slot: slot - 0.5 - num("kindGap") * 0.3, title: p.kind, count: 0, id: `${p.shelf}-${p.kind}`, main: false, pos: 1 + ((sub - 1) % Math.max(1, num("tabs") - 1)), first: i, last: i });
    }
    const main = [...guides].reverse().find((g) => g.main);
    if (main) main.last = i;
    slots.push(slot);
    slot += 1;
  });
  const total = slot + num("shelfGap");
  const pitch = 360 / total;
  const lo = Math.floor(turn);
  /** The slot at the mark: between two cards while the wheel is turning. */
  const here = slots[lo] + (slots[Math.min(n - 1, lo + 1)] - slots[lo]) * (turn - lo);
  /** Cards from the mark, the short way round, as a signed fraction. */
  const away = (i: number) => {
    let d = i - turn;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  };
  const bearing = (i: number) => (slots[i] - here) * pitch + Math.sign(away(i)) * lean(Math.abs(away(i))) * num("fan") * pitch * 0.5;
  const slotBearing = (s: number) => (s - here) * pitch;
  /** How far out a card is: all the way at the mark, sliding back in as it leaves. */
  const drawn = (i: number) => clamp(1 - Math.abs(away(i)) * 2, 0, 1);
  const linked = new Set(page.links ?? []);
  const outline = mode === "scope";
  const windowed = mode === "volvelle";
  const reach = Math.round(windowed ? num("window") / 2 : num("names"));
  const rowHigh = Math.max(10, ((2 * Math.PI * (R - L / 2)) / total) * 0.98);

  // ---------- the cards ----------
  const cards: ReactNode[] = [];
  const marks: ReactNode[] = [];
  const hits: ReactNode[] = [];
  pages.forEach((p, i) => {
    const a = bearing(i);
    const held = i === sel;
    const aside = live?.off?.[i] ?? false;
    const kin = p.shelf === page.shelf;
    const major = (i + 1) % every === 0;
    const tier = mode === "file" ? 1 : major ? 1 : (i + 1) % 5 === 0 ? lerp(1, 0.74, num("tiers")) : lerp(1, 0.44, num("tiers"));
    // a card the search set aside sinks to half its length
    const len = L * tier * (aside ? 0.5 : 1);
    const t = (num("weight") + num("time") * Math.sqrt(p.minutes ?? 0) * 0.9) * (mode === "file" || major ? 1 : lerp(1, 0.75, num("tiers")));
    const out = Math.max(pull * drawn(i), p.href && linked.has(p.href) && !aside ? pull * num("linked") : 0, i === live?.show && !held ? pull * 0.45 : 0);
    const masked = windowed && Math.abs(away(i)) > reach;
    const strength = aside ? 0.14 : held || i === live?.show ? 1 : (kin ? Math.min(1, num("rest") + 0.3) : num("rest")) * (masked ? 0.4 : 1);
    cards.push(
      <g key={p.href ?? p.title} transform={`rotate(${a.toFixed(3)} ${CX} ${CY})`} opacity={strength}>
        {/* afterglow: only the card that moved leaves a trail, brightest at its head */}
        {held && outline
          ? Array.from({ length: num("trail") }, (_, k) => (
              <rect key={k} x={CX + R - len + (pull * k) / (num("trail") + 1)} y={CY - t / 2} width={len} height={t} fill="none" stroke={ACCENT} strokeWidth={1} opacity={0.12 + (0.5 * k) / (num("trail") + 1)} />
            ))
          : null}
        <rect
          x={CX + R - len + out}
          y={CY - t / 2}
          width={len}
          height={t}
          fill={outline ? "none" : held ? ACCENT : INK}
          stroke={outline ? (held ? ACCENT : INK) : "none"}
          strokeWidth={outline ? Math.max(1, num("weight") * 0.5) : 0}
        />
        {/* the order line: one stroke across every card's edge; a card out of place would break it */}
        {on("order") && !outline ? <rect x={CX + inner + out + (L - 6) * (i / (n - 1)) + (L - len)} y={CY - t / 2 - 0.5} width={3} height={t + 1} fill={GROUND} /> : null}
        {/* where the card in hand belongs while it is out */}
        {held && on("out") ? <rect x={CX + R - len} y={CY - Math.max(t, 5) / 2} width={len} height={Math.max(t, 5)} fill="none" stroke={ACCENT} strokeWidth={1} strokeDasharray="4 3" /> : null}
      </g>,
    );

    // live: a card's whole slot takes the pointer, not its thin line
    if (live && !aside) {
      hits.push(
        <rect
          key={`h${i}`}
          transform={`rotate(${a.toFixed(3)} ${CX} ${CY})`}
          x={CX + inner - 8}
          y={CY - rowHigh / 2}
          width={L + pull + 16}
          height={rowHigh}
          fill="transparent"
          style={{ cursor: "pointer" }}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") live.onPeek?.(i);
          }}
          onPointerLeave={() => live.onPeek?.(null)}
          onClick={() => live.onPick?.(i)}
        />,
      );
    }

    // numerals away from the mark stand upright
    const numbered = str("numerals") === "all" || (str("numerals") === "majors" && major);
    if (numbered && !aside && Math.abs(away(i)) > reach + 0.5) {
      const [x, y] = at(R + 20, a);
      marks.push(
        <text key={`n${i}`} x={x} y={y} fontSize={11} textAnchor="middle" dominantBaseline="central" fill={INK} opacity={0.55} style={{ fontVariantNumeric: "tabular-nums" }}>
          {two(i + 1)}
        </text>,
      );
    }
  });

  // ---------- names: along the radius, level only at the mark ----------
  const names: ReactNode[] = [];
  for (let d = -reach - 1; d <= reach + 1; d++) {
    const i = (sel + d + n) % n;
    const far = Math.abs(away(i));
    if (Math.round(far) !== Math.abs(d) || live?.off?.[i]) continue;
    const held = i === sel;
    // a name fades with its distance from the mark, and is gone one card past the last that shows
    const fade = clamp(reach + 1 - far, 0, 1) * (held ? 1 : lerp(0.92, 0.18, clamp(far / Math.max(1, reach), 0, 1) * num("fade")));
    const x = CX + R + pull * drawn(i) + 16;
    names.push(
      <g
        key={`t${i}`}
        transform={`rotate(${bearing(i).toFixed(3)} ${CX} ${CY})`}
        opacity={Number(fade.toFixed(3))}
        fill={held ? ACCENT : INK}
        style={live ? { cursor: "pointer" } : undefined}
        onClick={live ? () => live.onPick?.(i) : undefined}
        onPointerEnter={live ? (e) => e.pointerType === "mouse" && live.onPeek?.(i) : undefined}
        onPointerLeave={live ? () => live.onPeek?.(null) : undefined}
      >
        <text x={x} y={CY} fontSize={num("nameSize") * 0.72} dominantBaseline="central" opacity={0.7} style={{ fontVariantNumeric: "tabular-nums" }}>
          {two(i + 1)}
        </text>
        <text x={x + num("nameSize") * 1.55} y={CY} fontSize={num("nameSize")} dominantBaseline="central">
          {pages[i].title}
        </text>
      </g>,
    );
  }

  // ---------- guide cards: taller than the cards, their tabs stepping across ----------
  const tall = (num("guide") / 100) * L;
  const guideMarks = guides.map((g) => {
    const a = slotBearing(g.slot);
    const near = Math.abs(((a + 540) % 360) - 180) < (reach + 1.5) * pitch;
    const tabs = Math.max(1, num("tabs"));
    const tabAt = R + (tall * (g.main ? 0 : g.pos)) / tabs;
    const stands = (mode === "file" || mode === "volvelle") && tall > 0;
    return (
      <g key={g.id} transform={`rotate(${a.toFixed(3)} ${CX} ${CY})`}>
        {stands ? (
          <>
            <rect x={CX + inner} y={CY - num("weight") * 0.3} width={L + tall} height={num("weight") * 0.6} fill={INK} opacity={g.main ? 0.8 : 0.45} />
            <rect x={CX + tabAt} y={CY - num("weight") * 1.4} width={Math.max(6, tall / tabs)} height={num("weight") * 2.8} fill={g.id === page.shelf ? ACCENT : INK} opacity={g.main ? 1 : 0.6} />
          </>
        ) : null}
        {g.main && str("labels") === "spoke" && near ? (
          <text x={CX + R + (stands ? tall : 0) + 16} y={CY} fontSize={11} dominantBaseline="central" fill={g.id === page.shelf ? ACCENT : INK} style={{ letterSpacing: "0.14em", textTransform: "uppercase", fontWeight: 600 }}>
            {g.title} {g.count}
          </text>
        ) : null}
      </g>
    );
  });

  // ---------- the rim: shelf arcs, shelf names, rails, bearing scale, range rings ----------
  const rim: ReactNode[] = [];
  guides
    .filter((g) => g.main)
    .forEach((g) => {
      const a0 = slotBearing(slots[g.first] - 0.5);
      const a1 = slotBearing(slots[g.last] + 0.5);
      const held = g.id === page.shelf;
      if (on("arcs")) rim.push(<path key={`arc-${g.id}`} d={arc(inner - 7, a0, a1)} fill="none" stroke={held ? ACCENT : INK} strokeWidth={held ? 2 : 1} opacity={held ? 1 : 0.4} />);
      if (str("labels") === "rim") {
        const mid = (a0 + a1) / 2;
        const half = Math.max((a1 - a0) / 2, 34);
        // lettering runs the other way round on the lower half, so it is never upside down
        const upper = Math.sin(rad(mid)) < 0;
        rim.push(
          <g key={`lab-${g.id}`} fill={held ? ACCENT : INK} opacity={held ? 1 : 0.6}>
            <path id={`rw-${g.id}`} d={arc(upper ? inner - 30 : inner - 21, mid - half, mid + half, upper)} fill="none" />
            <text fontSize={11} style={{ letterSpacing: "0.14em", textTransform: "uppercase", fontWeight: 600 }}>
              <textPath href={`#rw-${g.id}`} startOffset="50%" textAnchor="middle">
                {g.title} {g.count}
              </textPath>
            </text>
          </g>,
        );
      }
    });
  if (str("rails") !== "none") rim.push(<circle key="rail-in" cx={CX} cy={CY} r={inner} fill="none" stroke={INK} strokeWidth={1} opacity={0.3} />);
  if (str("rails") === "both") rim.push(<circle key="rail-out" cx={CX} cy={CY} r={R} fill="none" stroke={INK} strokeWidth={1} opacity={0.3} />);
  if (on("hub")) rim.push(<circle key="hub" cx={CX} cy={CY} r={Math.max(20, inner - 18)} fill="none" stroke={INK} strokeWidth={1} opacity={0.18} />);
  if (mode === "scope") {
    const rings = num("rings");
    for (let k = 1; k <= rings; k++) rim.push(<circle key={`ring${k}`} cx={CX} cy={CY} r={((inner - 18) * k) / (rings + 1)} fill="none" stroke={INK} strokeWidth={1} opacity={0.14} />);
    // the bearing line to the card in hand: chosen, so dashed
    rim.push(<line key="ebl" x1={CX} y1={CY} x2={CX + inner - 12} y2={CY} stroke={ACCENT} strokeWidth={1} strokeDasharray="6 5" opacity={0.8} />);
  }
  if ((mode === "scope" || mode === "scale") && str("bearing") !== "none") {
    // the bearing scale belongs to the frame: it stays put while the wheel turns inside it
    const by = str("bearing") === "5°" ? 5 : 10;
    for (let deg = 0; deg < 360; deg += by) {
      if (Math.abs(((deg + 540) % 360) - 180) < (reach + 1) * pitch) continue;
      const long = deg % 30 === 0;
      const [x0, y0] = at(R + pull + 30, deg);
      const [x1, y1] = at(R + pull + 30 + (long ? 12 : 12 * 0.44), deg);
      rim.push(<line key={`b${deg}`} x1={x0} y1={y0} x2={x1} y2={y1} stroke={INK} strokeWidth={long ? 1.5 : 1} opacity={0.4} />);
    }
  }
  if (on("home")) {
    // home is the empty slot before the first card: a place, not a card
    const a = slotBearing(-0.5 - num("shelfGap") * 0.75);
    if (Math.abs(((a + 540) % 360) - 180) > (reach + 1) * pitch) {
      const [x, y] = at(R + 20, a);
      rim.push(
        <text key="home" x={x} y={y} fontSize={11} textAnchor="middle" dominantBaseline="central" fill={INK} opacity={0.55}>
          0
        </text>,
      );
    }
  }

  // ---------- the index: fixed on the frame ----------
  const tip = inner - 10;
  const index =
    str("index") === "triangle" ? (
      <path d={`M${CX + tip} ${CY - 1.5}L${CX + tip - 24} ${CY - 10}L${CX + tip - 24} ${CY + 10}L${CX + tip} ${CY + 1.5}Z`} fill={ACCENT} />
    ) : str("index") === "notch" ? (
      <g stroke={ACCENT} strokeWidth={2} fill="none">
        <path d={arc(inner - 12, -pitch * 0.7, -pitch * 0.32)} />
        <path d={arc(inner - 12, pitch * 0.32, pitch * 0.7)} />
      </g>
    ) : (
      <line x1={CX + tip - 34} y1={CY} x2={CX + tip} y2={CY} stroke={ACCENT} strokeWidth={2} />
    );

  // ---------- the paper wheel's top disc: a hard cut edge and a window at the mark ----------
  const disc = windowed ? (
    <g fill="none" stroke={INK}>
      <circle cx={CX} cy={CY} r={R + 12} strokeWidth={1} opacity={0.55} />
      <path d={sector(inner - 26, R + 330, -(reach + 0.6) * pitch, (reach + 0.6) * pitch)} strokeWidth={1.5} strokeLinejoin="round" opacity={0.8} />
      {/* the thumb notch the disc is turned by */}
      <path d={`M${CX - 22} ${CY + R + 12}A22 22 0 0 0 ${CX + 22} ${CY + R + 12}`} strokeWidth={1} opacity={0.55} />
    </g>
  ) : null;

  // ---------- the middle ----------
  const hubR = Math.max(60, inner - 34);
  const box = hubR * 1.36;
  const round = str("middle") === "disc" && !windowed;
  const middle = round ? (
    // the card in hand, round: its picture in a circle, its title and place lettered round it
    // a little inside the spindle, so its ring of ticks keeps clear of the shelf names on the rim
    <foreignObject x={CX - hubR * 0.92} y={CY - hubR * 0.92} width={hubR * 1.84} height={hubR * 1.84}>
      <div className="rw-art-disc" data-live={live ? "" : undefined} onClick={live ? () => live.onOpen?.(shown) : undefined}>
        <Disc page={face} index={shown} n={n} shelf={shelves.find((s) => s.id === face.shelf)} pictured={pages.filter((p) => p.image)} />
      </div>
    </foreignObject>
  ) : str("middle") === "eyelet" || windowed ? (
      <g fill="none" stroke={INK}>
        <circle cx={CX} cy={CY} r={9} strokeWidth={2} />
        <circle cx={CX} cy={CY} r={17} strokeWidth={1} opacity={0.6} />
        {/* the dead zone round the eyelet carries nothing */}
        <circle cx={CX} cy={CY} r={36} strokeWidth={1} strokeDasharray="2 5" opacity={0.35} />
      </g>
    ) : str("middle") === "number" ? (
      <g textAnchor="middle" fill={INK}>
        <text x={CX} y={CY + 6} fontSize={Math.min(hubR * 0.9, 190)} dominantBaseline="central" fill={ACCENT} style={{ fontFamily: "var(--font-heading)", fontVariantNumeric: "tabular-nums", letterSpacing: "-0.04em" }}>
          {two(shown + 1)}
        </text>
        <text x={CX} y={CY + Math.min(hubR * 0.9, 190) * 0.62} fontSize={13} opacity={0.7}>
          of {n} · {shelves.find((s) => s.id === face.shelf)?.title}
        </text>
      </g>
    ) : (
      <foreignObject x={CX - box / 2} y={CY - box / 2} width={box} height={box}>
        <div className="rw-art-mid" data-live={live ? "" : undefined} onClick={live ? () => live.onOpen?.(shown) : undefined}>
          {face.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={face.image} alt="" />
          ) : (
            <b>{face.stat?.value ?? two(shown + 1)}</b>
          )}
          <small>{face.stat && !face.image ? face.stat.label : `${two(shown + 1)} / ${n} · ${face.kind}`}</small>
          <strong>{face.title}</strong>
        </div>
      </foreignObject>
    );

  // ---------- what the card holds, on the far side from its name ----------
  const left = CX - R - pull - 60;
  const wired = (face.links ?? []).map((href) => pages.findIndex((p) => p.href === href)).filter((i) => i >= 0);
  const side =
    on("side") && left > 250 ? (
      <foreignObject x={Math.max(24, left - 320)} y={CY - 250} width={Math.min(320, left - 24)} height={500}>
        <div className="rw-art-side">
          {face.summary ? <p>{face.summary}</p> : null}
          {face.sections?.length ? (
            <ol>
              {face.sections.map((s, i) => (
                <li key={s}>
                  <i>{two(i + 1)}</i> {s}
                </li>
              ))}
            </ol>
          ) : null}
          {wired.length ? (
            <ul>
              {wired.map((i) => (
                <li key={i}>
                  {live ? (
                    <button type="button" onClick={() => live.onPick?.(i)}>
                      <i>{two(i + 1)}</i> {pages[i].title}
                    </button>
                  ) : (
                    <>
                      <i>{two(i + 1)}</i> {pages[i].title}
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          {live && face.href ? (
            <button type="button" className="rw-art-open" onClick={() => live.onOpen?.(shown)}>
              Open it →
            </button>
          ) : null}
        </div>
      </foreignObject>
    ) : null;

  return (
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`The wheel, ${page.title} in hand`} style={{ fontFamily: "var(--font-main)" }}>
      {rim}
      {disc}
      {guideMarks}
      {cards}
      {marks}
      {names}
      {index}
      {hits}
      {middle}
      {side}
    </svg>
  );
}
