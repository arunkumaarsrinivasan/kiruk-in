/**
 * PROTO read-home — /proto/read-home
 *
 * Directions for the Read home behind a picker, beside the page as it is
 * now. Throwaway: nothing in production imports from src/proto/read-home.
 */
import { ReadHome } from "@/components/read/ReadHome";
import { getReadDirectory, getReadFeatured } from "@/lib/content/read/directory";
import { getProtoData } from "@/proto/read-home/data";
import { Harness } from "@/proto/read-home/Harness";

export default async function ProtoReadHomePage({ searchParams }: { searchParams: Promise<{ v?: string; round?: string; clean?: string }> }) {
  const { v, round, clean } = await searchParams;
  const all = getReadDirectory();
  const { shelves, pages } = getProtoData();

  return (
    <Harness
      initial={Number(v) || 1}
      round={round === "1" ? 1 : 2}
      clean={clean === "1"}
      shelves={shelves}
      pages={pages}
      baseline={<ReadHome shelves={all} all={all} featured={getReadFeatured()} query="" />}
    />
  );
}
