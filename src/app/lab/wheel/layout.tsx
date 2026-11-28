import type { Metadata } from "next";
import { NotebookEraRoot } from "@/components/notebook";

export const metadata: Metadata = {
  title: "Lab · Wheel",
  robots: { index: false, follow: false },
};

/** LAB wheel: the real era surface, so every variation is drawn in an era's own colours and faces. */
export default function LabWheelLayout({ children }: { children: React.ReactNode }) {
  return <NotebookEraRoot chrome="notebook">{children}</NotebookEraRoot>;
}
