/**
 * PROTO read-rework — /proto/read-rework
 *
 * Round 1 (`?round=1`): three directions for reading a page on Read, beside
 * today's frame. Round 2 (`?round=2`): the chosen one, Rim, grown into the eye
 * (docs/READ_EYE_PLAN.md): Rim, Globe, Fixation, Lesson. Round 3 (default):
 * the lesson with its three modes in one control, set below or above the
 * page. Real era tokens. `?p=` picks the page: reads (a lesson written for
 * the format), eye, essay, phosphor, calm, work, skill. `?m=` picks the mode:
 * read, scroll, listen. Round 4 (default): how a lesson flows, Page, Steps or
 * Stage; `?ctl=seam` swaps the lid control's form.
 * Throwaway: nothing in production imports from src/proto/read-rework.
 */
import { readRail } from "@/lib/content/read/rail";
import { getDirectory, getDoc, LESSONS, SAMPLES } from "@/proto/read-rework/data";
import { Harness } from "@/proto/read-rework/Harness";

export default async function ProtoReadReworkPage({ searchParams }: { searchParams: Promise<{ v?: string; p?: string; round?: string }> }) {
  const { v, p, round } = await searchParams;
  const r = round === "1" ? 1 : round === "2" ? 2 : round === "3" ? 3 : 4;
  const key = p && (SAMPLES[p] || LESSONS[p]) ? p : r >= 3 ? "reads" : "eye";
  const doc = await getDoc(key);
  const all = getDirectory();
  const rail = readRail({ shelf: doc.page.shelf, href: doc.page.href, sections: doc.sections });
  return <Harness initial={Number(v) || (r >= 3 ? 1 : 2)} round={r} doc={doc} all={all} rail={rail} />;
}
