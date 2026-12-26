/**
 * Fetches the era picker and the live eye it draws (about 400 KB of three.js).
 * Called when someone points at, focuses or presses a way into the picker, never
 * on a timer: idle prefetch sent it to every visitor, and its parse landed on
 * the first taps.
 */
export function prefetchEraPicker() {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return;
  void import("./EraTimeMachine");
  void import("@/components/three/eye/EyeStage");
}
