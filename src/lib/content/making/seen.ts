import "server-only";
import { cache } from "react";
import { MAKING_PATH, getMakingEntries, getMakingNode } from "./index";

/**
 * "Seen from": every making-of entry whose text links to this one, with the
 * sentence the link sits in (docs/READ_MDX_RESEARCH.md §4, component 10).
 * Lineage says how two entries are related; this says where one is mentioned
 * in the other's words. Read from the MDX bodies, so a new link appears here by
 * being written.
 */

export interface SeenFrom {
  title: string;
  href: string;
  kindLabel: string;
  made: string;
  /** The sentence the link is in, as plain text. */
  sentence: string;
  /** The link's own words inside that sentence. */
  phrase: string;
}

/** Markdown and MDX down to the words a reader sees. */
const plain = (s: string) =>
  s
    .replace(/<[A-Za-z][^>]*\/>/g, "")
    .replace(/<\/?[A-Za-z][^>]*>/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

const LINK = /\[([^\]]+)\]\(\/making\/([a-z0-9-]+)(?:#[^)]*)?\)/g;

const seenIndex = cache(function seenIndex(): Map<string, SeenFrom[]> {
  const out = new Map<string, SeenFrom[]>();
  for (const e of getMakingEntries()) {
    const from = getMakingNode(e.slug);
    if (!from) continue;
    const told = new Set<string>();
    // a paragraph at a time, so a sentence never runs across blocks
    for (const para of e.body.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
      for (const m of para.matchAll(LINK)) {
        const [, words, to] = m;
        if (to === e.slug || told.has(to)) continue;
        told.add(to);
        const text = plain(para);
        const phrase = plain(words);
        const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/);
        const sentence = sentences.find((s) => s.includes(phrase)) ?? text;
        const list = out.get(to) ?? [];
        list.push({ title: from.title, href: `${MAKING_PATH}/${e.slug}`, kindLabel: from.kindLabel, made: from.made, sentence, phrase });
        out.set(to, list);
      }
    }
  }
  return out;
});

export function getSeenFrom(slug: string): SeenFrom[] {
  return seenIndex().get(slug) ?? [];
}
