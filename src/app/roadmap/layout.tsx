import type { Metadata } from "next";
import { shareImage, shareMedia } from "@/lib/link-previews/share-image";
import { SITE_URL } from "@/lib/site";

const TITLE = "Roadmap — What Kiruk is building next";
const DESCRIPTION =
  "Public roadmap of ongoing experiments, side projects, and design engineering bets by Arun Kumaar Sreenivasan (Kiruk).";

export const metadata: Metadata = {
  title: "Roadmap",
  description: DESCRIPTION,
  alternates: { canonical: "/roadmap" },
  openGraph: {
    ...shareMedia("/roadmap"),
    type: "website",
    url: `${SITE_URL}/roadmap`,
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [shareImage("/roadmap")],
  },
};

export default function RoadmapLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <p className="sr-only">{DESCRIPTION}</p>
      {children}
    </>
  );
}
