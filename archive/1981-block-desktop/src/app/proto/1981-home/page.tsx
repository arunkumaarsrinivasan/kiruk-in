import type { Metadata } from "next";
import { Home1981 } from "@/components/era-shell/archetypes/xerox-bitmap/home/Home1981";
import { In1981 } from "./In1981";

export const metadata: Metadata = {
  title: "Proto · 1981 home, the desktop built of blocks",
  robots: { index: false, follow: false },
};

export default function Proto1981HomePage() {
  return (
    <>
      <In1981 />
      <Home1981 />
    </>
  );
}
