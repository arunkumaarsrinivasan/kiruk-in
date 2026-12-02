import "server-only";
import fs from "node:fs";
import path from "node:path";
import { MAKING_MDX } from "@/components/making/mdx";
import { renderMdx, type MdxComponentScope } from "@/lib/content";
import { getLineage, getMakingEntry } from "@/lib/content/making";
import { getNotebookEntry } from "@/lib/content/notebook";
import { getPracticeEntry } from "@/lib/content/practice";
import { sectionsOf } from "@/lib/content/read/rail";
import { getReadWheel } from "@/lib/content/read/wheel";
import { getSkill, skillToMdx } from "@/lib/content/skills";
import { Lids, Pupil, Stops, Window } from "./flow";
import type { ProtoPage, ProtoDoc, Linked } from "./types";

/**
 * PROTO read-rework data. The pages a reader can walk between inside the
 * prototype (one per kind, picked for being long, short, pictured or full of
 * tables), and the whole directory flattened, from the same lists the real
 * Read uses. Throwaway: nothing in production imports from here.
 */

export const SAMPLES: Record<string, string> = {
  essay: "/notebook/variation-keeps-me-alive",
  eye: "/making/loader-eye",
  phosphor: "/making/1970-phosphor",
  calm: "/making/calm",
  work: "/practice/how-i-work",
  skill: "/skills/eye-ideation",
};

export const sampleKey = (href?: string) => Object.entries(SAMPLES).find(([, h]) => h === href)?.[0];

/**
 * Round 3: lessons written for the format (words, figures and score made
 * together), kept inside the prototype until Arun approves the writing. Not
 * in content/, so nothing on the real site lists them. Body: lessons/<key>.mdx,
 * score: score.ts, voice: narrate.py --page <key>.
 */
export const LESSONS: Record<string, { file: string; title: string; lede: string; minutes: number; after: string }> = {
  reads: {
    file: "how-the-eye-reads.mdx",
    title: "How the eye reads",
    lede: "Your eye does not glide along a line of text. It jumps, stops, sees a few letters sharply and guesses the rest. Read is built on that.",
    minutes: 3,
    after: "/making/loader-eye",
  },
  // the loader-eye page rewritten for the format (Arun, 2026-12-02); its facts are the real page's, nothing new
  loader: {
    file: "inside-the-loader-eye.mdx",
    title: "Inside the loader eye",
    lede: "One eye, drawn live in the browser and lit only by the screen in front of it. It took four tries in six months, and it changes era by blinking.",
    minutes: 4,
    after: "/making/loader-eye",
  },
};
const lessonHref = (key: string) => `/proto/read-rework?p=${key}`;

export function getDirectory(): ProtoPage[] {
  const { shelves, pages } = getReadWheel();
  const title = Object.fromEntries(shelves.map((s) => [s.id, s.title]));
  const out: ProtoPage[] = pages.map((p, i) => ({
    n: i + 1,
    shelf: p.shelf,
    shelfTitle: title[p.shelf] ?? p.shelf,
    kind: p.kind,
    title: p.title,
    href: p.href,
    summary: p.summary,
    meta: p.meta,
    image: p.image,
    minutes: p.minutes,
    sample: sampleKey(p.href),
  }));
  // the prototype's own lessons take a place on the shelf, after the page they follow
  for (const [key, l] of Object.entries(LESSONS)) {
    const at = out.findIndex((p) => p.href === l.after);
    if (at < 0) continue;
    out.splice(at + 1, 0, { ...out[at], kind: "Lesson", title: l.title, href: lessonHref(key), summary: l.lede, meta: undefined, image: undefined, minutes: l.minutes, sample: key });
  }
  return out.map((p, i) => ({ ...p, n: i + 1 }));
}

/** The pages either side of this one on its shelf, in the directory's order. */
function neighbours(all: ProtoPage[], href: string): { prev?: ProtoPage; next?: ProtoPage } {
  const here = all.find((p) => p.href === href);
  if (!here) return {};
  const shelf = all.filter((p) => p.shelf === here.shelf && p.href);
  const i = shelf.findIndex((p) => p.href === href);
  return { prev: shelf[i - 1], next: shelf[i + 1] };
}

export async function getDoc(key: string): Promise<ProtoDoc> {
  const lesson = LESSONS[key];
  const href = lesson ? lessonHref(key) : (SAMPLES[key] ?? SAMPLES.eye);
  const all = getDirectory();
  const page = all.find((p) => p.href === href) as ProtoPage;
  const [, root, slug] = lesson ? ["", "lesson", key] : href.split("/");
  const scope = { ...MAKING_MDX, Stops, Window, Pupil, Lids } as unknown as MdxComponentScope;
  const lin = (label: string, list: { title: string; href: string; summary?: string }[]): Linked => ({ label, pages: list });

  let source = "";
  let lede = page.summary ?? "";
  let facts: string[] = [];
  let linked: Linked[] = [];

  if (lesson) {
    source = fs.readFileSync(path.join(process.cwd(), "src/proto/read-rework/lessons", lesson.file), "utf8");
    lede = lesson.lede;
    facts = ["Draft, written for the format"];
  } else if (root === "notebook") {
    const post = getNotebookEntry(slug);
    source = post?.body ?? "";
    lede = post?.summary.excerpt ?? lede;
    facts = [post?.summary.date ? new Date(post.summary.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""].filter(Boolean);
  } else if (root === "making") {
    const entry = getMakingEntry(slug);
    source = entry?.body ?? "";
    lede = entry?.frontmatter.tldr ?? lede;
    facts = entry ? [`Made ${entry.frontmatter.made}`] : [];
    linked = getLineage(slug).map((g) => lin(g.label, g.nodes.map((n) => ({ title: n.title, href: n.href, summary: n.tldr }))));
  } else if (root === "practice") {
    const entry = getPracticeEntry(slug);
    source = entry?.body ?? "";
    lede = entry?.frontmatter.summary ?? lede;
    facts = [entry?.frontmatter.review ? "Draft" : "", entry?.frontmatter.updated ? `Updated ${entry.frontmatter.updated}` : ""].filter(Boolean);
  } else if (root === "skills") {
    const skill = getSkill(slug);
    source = skill ? skillToMdx(skill.body) : "";
    lede = skill ? `${skill.summary}.` : lede;
    facts = [`.claude/skills/${slug}/SKILL.md`];
  }

  const { prev, next } = neighbours(all, href);
  const body = await renderMdx(source, scope);

  return {
    key,
    page,
    lede,
    facts,
    sections: sectionsOf(source),
    linked,
    prev,
    next,
    body,
  };
}
