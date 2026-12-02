/**
 * PROTO read-rework — /proto/read-rework
 *
 * Round 1 (`?round=1`): three directions for reading a page on Read, beside
 * today's frame. Round 2 (default): the chosen one, Rim, grown into the eye
 * (docs/READ_EYE_PLAN.md): Rim, Globe, Fixation, Lesson. Real pages, real era
 * tokens. `?p=` picks the page: essay, eye, phosphor, calm, work, skill.
 * Throwaway: nothing in production imports from src/proto/read-rework.
 */
import { readRail } from "@/lib/content/read/rail";
import { getDirectory, getDoc, SAMPLES } from "@/proto/read-rework/data";
import { Harness } from "@/proto/read-rework/Harness";

export default async function ProtoReadReworkPage({ searchParams }: { searchParams: Promise<{ v?: string; p?: string; round?: string }> }) {
  const { v, p, round } = await searchParams;
  const key = p && SAMPLES[p] ? p : "eye";
  const doc = await getDoc(key);
  const all = getDirectory();
  const rail = readRail({ shelf: doc.page.shelf, href: doc.page.href, sections: doc.sections });
  return <Harness initial={Number(v) || 2} round={round === "1" ? 1 : 2} doc={doc} all={all} rail={rail} />;
}
