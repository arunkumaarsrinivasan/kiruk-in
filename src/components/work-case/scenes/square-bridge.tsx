"use client";

import { Archive, BookBookmark, BookOpen, Briefcase, CaretDown, Medal, Plus, ProjectorScreenChart, SquaresFour, Star, Sword, Users } from "phosphor-react";
import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { Bar, Collapse, Stage, clock, type Act, type LookTokens } from "@/components/stageshow";
import type { SceneProps } from "./types";
import "./square-bridge.css";

/*
 * Square Bridge, rebuilt from its Figma file ("Finalized Screen - Square
 * Bridge", decoded from canvas.fig). Sizes, radii, colours and labels are
 * the file's own:
 *
 *   quick access   component set "Group 9409": a 306 × 120 panel, radius 24,
 *                  #2d3b40; 40 px tiles, radius 16, white at 40%; add rows
 *                  radius 7, #81898c; the search state 306 × 196.
 *   student        "TV - 29" and the exported Square Link profile: a 240 px
 *                  seven-sided radar in five rings, the yellow #ebe30d tab bar.
 *   college        "Frame 427322296" and the exported Square Quest profile:
 *                  the orange #f2935c tab bar, the #f0fafc panel.
 *
 * Phosphor is the file's icon set. Its type is Clash Grotesk, which this
 * site does not carry yet, so the stack falls through to the site's sans.
 * The file spells the first tile "Archieve"; here it is "Archive".
 *
 * These are real product screens, so they are never drawn in an era's
 * medium: the look prop is ignored and the root carries data-real.
 */

const W = 560;
const H = 340;

const FONT = '"Clash Grotesk Variable", "Clash Grotesk", var(--font-2026-sans, "Geist"), "Segoe UI", system-ui, sans-serif';

const TOKENS: LookTokens = {
  "--ss-font": FONT,
  "--ss-canvas": "#ffffff",
  "--ss-well": "#ffffff",
  "--ss-surface": "#ffffff",
  "--ss-text": "#4b5a60",
  "--ss-text-strong": "#121d26",
  "--ss-text-faint": "#81898c",
  "--ss-accent": "#f2935c",
};

type IconType = ComponentType<{ size?: number | string; weight?: "fill" | "regular" | "bold"; className?: string }>;

function Root({ kind, children }: { kind: string; children: ReactNode }) {
  return (
    <div className={`sb-scene sb-${kind}`} data-real="">
      {children}
    </div>
  );
}

/* ── Quick access: the placement officer adds a shortcut ────────────────── */

type Quick = { view: "tiles" | "add" | "search"; added: boolean };
const quickStart: Quick = { view: "tiles", added: false };
const quickPoster: Quick = { view: "tiles", added: true };

async function quickScript(a: Act<Quick>) {
  await a.wait(800);
  await a.click("qa-plus");
  await a.set({ view: "add" });
  await a.wait(700);
  await a.click("qa-add-dashboard");
  await a.set({ view: "search" });
  await a.wait(650);
  await a.move("qa-result");
  await a.wait(380);
  await a.click("qa-result");
  await a.set({ view: "tiles", added: true });
  // step off the panel, so the new tile is not under the pointer
  await a.move(a.layout === "wide" ? { x: 318, y: 262 } : { x: 300, y: 250 });
  await a.wait(1200);
}

function Tile({ icon: Icon, label, target, small }: { icon: IconType; label: string; target?: string; small?: boolean }) {
  return (
    <span className="sbq-tile" data-target={target} data-cursor={target ? "pointer" : undefined}>
      <span className="sbq-tile__face">
        <Icon weight="fill" className={small ? "sbq-ic sbq-ic--plus" : "sbq-ic"} />
      </span>
      <span className="sbq-tile__label">{label}</span>
    </span>
  );
}

function QuickPanel({ s }: { s: Quick }) {
  return (
    <div className="sbq-panel" data-view={s.view} data-target="qa-panel">
      <div className="sbq-layer sbq-tiles" data-on={s.view === "tiles" || undefined}>
        <Tile icon={Archive} label="Archive" />
        <Tile icon={BookBookmark} label="BookMark" />
        <span className="sbq-new" data-on={s.added || undefined}>
          <Tile icon={SquaresFour} label="CSE" />
        </span>
        <Tile icon={Plus} label={"Add Quick\nAccess"} target="qa-plus" small />
      </div>

      <div className="sbq-layer sbq-add" data-on={s.view === "add" || undefined}>
        <span className="sbq-row sbq-row--wide" data-target="qa-add-dashboard" data-cursor="pointer">
          <SquaresFour weight="fill" className="sbq-ic sbq-ic--row" />
          <span>Add Dashboard</span>
          <Plus weight="bold" className="sbq-ic sbq-ic--end" />
        </span>
        <span className="sbq-row sbq-row--left">
          <Archive weight="fill" className="sbq-ic sbq-ic--half" />
          <span>Add Archive</span>
        </span>
        <span className="sbq-row sbq-row--right">
          <BookBookmark weight="fill" className="sbq-ic sbq-ic--half" />
          <span>Add Bookmark</span>
        </span>
      </div>

      <div className="sbq-layer sbq-search" data-on={s.view === "search" || undefined}>
        <span className="sbq-row sbq-row--wide sbq-row--field">
          <SquaresFour weight="fill" className="sbq-ic sbq-ic--row" />
          <span>Search for Dashboard</span>
        </span>
        <span className="sbq-result" data-target="qa-result" data-cursor="pointer">
          CSE Java Interested Student
        </span>
        <span className="sbq-result sbq-result--rest">
          <span className="sbq-ghost" style={{ width: "46%" }} />
        </span>
        <span className="sbq-result sbq-result--rest sbq-result--last">
          <span className="sbq-ghost" style={{ width: "34%" }} />
        </span>
      </div>
    </div>
  );
}

export function SbQuickAccess({ still }: SceneProps) {
  return (
    <Root kind="quick">
      <Stage
        width={W}
        height={H}
        compact={{ below: 520, width: 358, height: 320 }}
        theme="light"
        tokens={TOKENS}
        initial={still ? quickPoster : quickStart}
        poster={quickPoster}
        script={still ? undefined : quickScript}
        play="once"
        cursor={{ at: { wide: { x: 318, y: 262 }, compact: { x: 300, y: 250 } } }}
      >
        {(s, _rect, layout) => (
          <>
            <div className="sbq-col">
              <div className="sbq-h">Quick Access</div>
              <QuickPanel s={s} />
              <div className="sbq-sub">
                <div className="sbq-h">Your Widgets</div>
                <span className="sbq-edit">Edit</span>
              </div>
              <div className="sbq-card">
                <div className="sbq-card__head">
                  <span className="sbq-chip" />
                  <span>Job Posting Count</span>
                </div>
              </div>
            </div>

            {layout === "wide" ? (
              <div className="sbq-side">
                <div className="sbq-h">Activity</div>
                <div className="sbq-days">
                  <span className="sbq-day sbq-day--on">
                    <span className="sbq-day__top">2 Booked</span>
                    <span className="sbq-day__body">
                      10
                      <br />
                      Tue
                    </span>
                  </span>
                  <span className="sbq-day">
                    <Bar w={22} h={7} tone={2} />
                    <Bar w={30} h={7} tone={2} />
                  </span>
                </div>
                <span className="sbq-tab">Bookings</span>
                <div className="sbq-booking">
                  <Bar w={104} h={8} tone={3} />
                  <div className="sbq-booking__row">
                    <span className="sbq-booking__dot" />
                    <Bar w={150} h={8} tone={2} />
                  </div>
                </div>
              </div>
            ) : null}
          </>
        )}
      </Stage>
    </Root>
  );
}

/* ── The radar both profiles share ──────────────────────────────────────── */

const SKILLS = ["NodeJS", "Next.js", "Blender", "ThreeJs", "Figma", "MongoDB", "Spline3D"] as const;
const AXES = SKILLS.length;

const angle = (i: number) => ((-90 + (360 / AXES) * i) * Math.PI) / 180;
const point = (i: number, radius: number): [number, number] => [Math.cos(angle(i)) * radius, Math.sin(angle(i)) * radius];
const ring = (radius: number) =>
  Array.from({ length: AXES }, (_, i) => point(i, radius).map((n) => n.toFixed(2)).join(",")).join(" ");

/** Ease each value to its target on the stage clock, so a shape redraws instead of swapping. */
function useEased(target: readonly number[], ms = 620): number[] {
  const [shown, setShown] = useState<number[]>(() => [...target]);
  const live = useRef<number[]>([...target]);
  useEffect(() => {
    const from = [...live.current];
    if (from.every((v, i) => v === target[i])) return;
    const start = clock.now();
    let raf = 0;
    const tick = () => {
      const t = Math.min(1, (clock.now() - start) / ms);
      const e = 1 - Math.pow(1 - t, 3);
      live.current = target.map((v, i) => from[i] + (v - from[i]) * e);
      setShown(live.current);
      if (t < 1) raf = clock.raf(tick);
    };
    raf = clock.raf(tick);
    return () => clock.cancelRaf(raf);
  }, [target, ms]);
  return shown;
}

function Radar({
  radius,
  values,
  picked,
  target,
  className,
}: {
  radius: number;
  /** One level per skill, 0 to 5. */
  values: readonly number[];
  /** The skill drawn as chosen. */
  picked?: number;
  /** Name the vertex and label of this skill for the cursor. */
  target?: { index: number; name: string };
  className?: string;
}) {
  const shown = useEased(values);
  const shape = shown.map((v, i) => point(i, (radius * v) / 5).map((n) => n.toFixed(2)).join(",")).join(" ");
  const box = radius + 2;
  return (
    <div className={`sb-radar ${className ?? ""}`} style={{ "--sb-r": `${radius}px` } as CSSProperties}>
      <svg viewBox={`${-box} ${-box} ${box * 2} ${box * 2}`} width={box * 2} height={box * 2} aria-hidden>
        {[5, 4, 3, 2, 1].map((k) => (
          <polygon key={k} className="sb-radar__ring" data-k={k} points={ring((radius * k) / 5)} />
        ))}
        <polygon className="sb-radar__shape" points={shape} />
        {SKILLS.map((name, i) => {
          const [x, y] = point(i, radius);
          return <circle key={name} className="sb-radar__dot" data-on={picked === i || undefined} cx={x} cy={y} r={picked === i ? 4 : 2.5} />;
        })}
      </svg>
      {SKILLS.map((name, i) => {
        const [x, y] = point(i, radius + 9);
        const side = Math.cos(angle(i)) > 0.25 ? "right" : Math.cos(angle(i)) < -0.25 ? "left" : y < 0 ? "top" : "bottom";
        const hit = target?.index === i;
        return (
          <span
            key={name}
            className="sb-radar__label"
            data-side={side}
            data-on={picked === i || undefined}
            data-target={hit ? target.name : undefined}
            data-cursor={hit ? "pointer" : undefined}
            style={{ left: `calc(50% + ${x.toFixed(1)}px)`, top: `calc(50% + ${y.toFixed(1)}px)` }}
          >
            {name}
          </span>
        );
      })}
    </div>
  );
}

function TabBar({ tabs, active }: { tabs: { icon: IconType; label: string }[]; active: number }) {
  return (
    <div className="sb-tabs">
      {tabs.map(({ icon: Icon, label }, i) => (
        <span key={label} className="sb-tab" data-on={i === active || undefined}>
          <Icon weight="fill" className="sb-tab__ic" />
          {label}
        </span>
      ))}
      <span className="sb-tab sb-tab--rest" />
    </div>
  );
}

/* ── Square Link: a student's skills, each one backed by work ───────────── */

/** Levels read off the exported profile screen. */
const STUDENT = [1.2, 2.6, 5, 1.6, 4.8, 1.5, 2.1] as const;
const BLENDER = 2;

const SKILL_ROWS: { name: string; top?: boolean; proof?: boolean }[] = [
  { name: "Figma", top: true },
  { name: "Next.js" },
  { name: "Blender", proof: true },
  { name: "ThreeJS", top: true },
  { name: "MongoDB" },
  { name: "Spline 3D" },
];
/** A phone column has room for the chosen skill and what follows it. */
const SKILL_ROWS_COMPACT = SKILL_ROWS.slice(2);

type Student = { open: boolean };

async function studentScript(a: Act<Student>) {
  await a.wait(900);
  await a.click("sk-blender");
  await a.set({ open: true });
  await a.wait(1600);
}

const STUDENT_TABS = [
  { icon: Sword, label: "Skills" },
  { icon: ProjectorScreenChart, label: "Projects" },
  { icon: Briefcase, label: "Experience" },
];

export function SbStudentProfile({ still }: SceneProps) {
  return (
    <Root kind="student">
      <Stage
        width={W}
        height={H}
        compact={{ below: 520, width: 358, height: 424 }}
        theme="light"
        tokens={{ ...TOKENS, "--ss-accent": "#ebe30d" }}
        initial={{ open: !!still }}
        poster={{ open: true }}
        script={still ? undefined : studentScript}
        play="once"
        cursor={{ at: { wide: { x: 300, y: 300 }, compact: { x: 300, y: 250 } } }}
      >
        {(s, _rect, layout) => (
          <>
            <TabBar tabs={layout === "wide" ? STUDENT_TABS : STUDENT_TABS.slice(0, 2)} active={0} />
            <div className="sb-panel">
              <Radar radius={layout === "wide" ? 80 : 68} values={STUDENT} picked={s.open ? BLENDER : undefined} target={{ index: BLENDER, name: "sk-blender" }} />
              <div className="sbs-list">
                {(layout === "wide" ? SKILL_ROWS : SKILL_ROWS_COMPACT).map((row) => (
                  <div key={row.name} className="sbs-item">
                    <div className="sbs-skill" data-on={(row.proof && s.open) || undefined}>
                      <span className="sbs-skill__mark" />
                      <span className="sbs-skill__name">{row.name}</span>
                      {row.top ? (
                        <span className="sbs-top">
                          <Sword weight="fill" className="sbs-top__ic" />
                          Top Skill
                        </span>
                      ) : null}
                      {row.proof ? <CaretDown weight="bold" className="sbs-caret" /> : null}
                    </div>
                    {row.proof ? (
                      <Collapse open={s.open}>
                        <div className="sbs-proof">
                          <div className="sbs-proof__head">
                            <span>Projects</span>
                            <span className="sbs-count">2</span>
                          </div>
                          <div className="sbs-proof__row">
                            <span>Library Management</span>
                            <span className="sbs-tag sbs-tag--mini">Mini Project</span>
                          </div>
                          <div className="sbs-proof__row">
                            <span>Classroom Attendance</span>
                            <span className="sbs-tag sbs-tag--own">Personal Project</span>
                          </div>
                        </div>
                      </Collapse>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </Stage>
    </Root>
  );
}

/* ── Square Quest: a college shows what each department is good at ──────── */

const DEPARTMENTS = ["Information Technology", "Computer Science", "Health Technology", "Food Technology"] as const;

/**
 * The first shape is read off the exported college profile screen. The file
 * draws only that one department, so the second is a stand-in, there to show
 * the chart redrawing; it is not data.
 */
const DEPARTMENT_SHAPES: readonly (readonly number[])[] = [
  [1.1, 2.6, 5, 1.9, 5, 1.6, 3.3],
  [4.6, 4.1, 1.4, 2.6, 2.2, 4.3, 1.3],
];

type College = { dept: number };

async function collegeScript(a: Act<College>) {
  await a.wait(900);
  await a.click("dept-1");
  await a.set({ dept: 1 });
  await a.wait(1600);
}

const COLLEGE_TABS = [
  { icon: Star, label: "Highlights" },
  { icon: BookOpen, label: "Department" },
  { icon: Medal, label: "About" },
];

export function SbCollegeProfile({ still }: SceneProps) {
  return (
    <Root kind="college">
      <Stage
        width={W}
        height={H}
        compact={{ below: 520, width: 358, height: 424 }}
        theme="light"
        tokens={TOKENS}
        initial={{ dept: still ? 1 : 0 }}
        poster={{ dept: 1 }}
        script={still ? undefined : collegeScript}
        play="once"
        cursor={{ at: { wide: { x: 300, y: 304 }, compact: { x: 306, y: 250 } } }}
      >
        {(s, _rect, layout) => (
          <>
            <TabBar tabs={layout === "wide" ? COLLEGE_TABS : COLLEGE_TABS.slice(0, 2)} active={1} />
            <div className="sb-panel">
              <div className="sbc-head">
                <span>Bachelor of Engineering</span>
                <span className="sbc-head__rule" />
                <Users weight="fill" className="sbc-head__ic" />
                <span>250</span>
              </div>
              <Radar radius={layout === "wide" ? 78 : 66} values={DEPARTMENT_SHAPES[s.dept]} />
              <div className="sbc-depts">
                {DEPARTMENTS.slice(0, layout === "wide" ? 4 : 2).map((name, i) => (
                  <span key={name} className="sbc-dept" data-on={s.dept === i || undefined} data-target={`dept-${i}`} data-cursor="pointer">
                    {name}
                  </span>
                ))}
                {layout === "compact" ? <span className="sbc-dept sbc-dept--rest" /> : null}
              </div>
            </div>
          </>
        )}
      </Stage>
    </Root>
  );
}
