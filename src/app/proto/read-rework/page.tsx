/**
 * PROTO read-rework — /proto/read-rework
 *
 * Three directions for reading a page on Read (and getting from it to the
 * next one), behind a picker, beside today's frame. Real pages, real era
 * tokens. `?p=` picks the page: essay, eye, phosphor, calm, work, skill.
 * Throwaway: nothing in production imports from src/proto/read-rework.
 */
import { readRail } from "@/lib/content/read/rail";
import { getDirectory, getDoc, SAMPLES } from "@/proto/read-rework/data";
import { Harness } from "@/proto/read-rework/Harness";

export default async function ProtoReadReworkPage({ searchParams }: { searchParams: Promise<{ v?: string; p?: string }> }) {
  const { v, p } = await searchParams;
  const key = p && SAMPLES[p] ? p : "eye";
  const doc = await getDoc(key);
  const all = getDirectory();
  const rail = readRail({ shelf: doc.page.shelf, href: doc.page.href, sections: doc.sections });
  return <Harness initial={Number(v) || 2} doc={doc} all={all} rail={rail} />;
}
