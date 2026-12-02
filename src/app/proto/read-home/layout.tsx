import type { Metadata } from "next";
import { NotebookEraRoot } from "@/components/notebook";

export const metadata: Metadata = {
  title: "Proto · Read home",
  robots: { index: false, follow: false },
};

/** PROTO read-home: the same era surface and navbar the real /notebook has. */
export default function ProtoReadHomeLayout({ children }: { children: React.ReactNode }) {
  return <NotebookEraRoot chrome="notebook">{children}</NotebookEraRoot>;
}
