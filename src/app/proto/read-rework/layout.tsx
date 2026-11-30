import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Proto · Read rework",
  robots: { index: false, follow: false },
};

/** PROTO read-rework: throwaway, noindex, not in the sitemap. */
export default function ProtoReadReworkLayout({ children }: { children: React.ReactNode }) {
  return children;
}
