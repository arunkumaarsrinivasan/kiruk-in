/**
 * PROTO nav-lids — /proto/nav-lids
 *
 * Three directions for the eyelid navigation behind a picker, beside the navbar
 * as it is now, all over the real site. Throwaway: nothing in production
 * imports from src/proto/nav-lids.
 */
import type { Metadata } from "next";
import { getReadDirectory } from "@/lib/content/read/directory";
import { getWorkCases } from "@/lib/content/work";
import { Harness } from "@/proto/nav-lids/Harness";
import type { IndexSection } from "@/proto/nav-lids/site";

export const metadata: Metadata = {
  title: "Proto · Nav lids",
  robots: { index: false, follow: false },
};

export default async function ProtoNavLidsPage({ searchParams }: { searchParams: Promise<{ v?: string; p?: string }> }) {
  const { v, p } = await searchParams;

  // What the Pull variant writes on its upper lid: every section, and what is in it.
  const index: IndexSection[] = [
    {
      id: "home",
      label: "Home",
      href: "/",
      note: "Who Arun is, and the way in to everything.",
      pages: [{ label: "About Arun Kumaar Sreenivasan", href: "/arun-kumaar-sreenivasan" }],
    },
    {
      id: "work",
      label: "Work",
      href: "/work",
      note: "Selected projects, on the desktop of the era you are in.",
      pages: getWorkCases().map((c) => ({ label: c.frontmatter.title, href: `/work/${c.frontmatter.project}`, meta: c.frontmatter.when })),
    },
    {
      id: "read",
      label: "Read",
      href: "/notebook",
      note: "Essays, how this was made, the work in words, and skills.",
      pages: getReadDirectory().map((s) => ({
        label: s.title,
        href: s.href && !s.href.endsWith(".xml") && s.href !== "/work" ? s.href : (s.groups[0]?.pages.find((pg) => pg.href)?.href ?? "/notebook"),
        meta: String(s.count),
      })),
    },
    { id: "contact", label: "Contact", href: "/contact", note: "Say hello. It reaches Arun directly.", pages: [] },
  ];

  // only a path on this site may be framed
  const start = p && p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/proto") ? p : "/";

  return <Harness initial={Number(v) || 1} start={start} index={index} />;
}
