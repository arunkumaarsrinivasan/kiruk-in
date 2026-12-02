/**
 * LAB wheel — /lab/wheel
 *
 * A generator for the Read wheel's look: click for a new variation, knobs for
 * every taste decision, save to keep one. Nothing in production imports it;
 * Save writes the look the real wheel reads (src/components/read/wheel/look.json).
 */
import { WheelLab } from "@/lab/wheel/WheelLab";
import { getReadWheel } from "@/lib/content/read/wheel";

export default function LabWheelPage() {
  const { shelves, pages } = getReadWheel();
  return <WheelLab shelves={shelves} pages={pages} />;
}
