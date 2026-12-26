"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { isOwnTraffic } from "@/lib/own-traffic";

const SpeedInsights = dynamic(
  () =>
    import("@vercel/speed-insights/next").then((m) => m.SpeedInsights),
  { ssr: false },
);

const Analytics = dynamic(
  () => import("@vercel/analytics/react").then((m) => m.Analytics),
  { ssr: false },
);

/** Every report passes here first: this browser's own checks are dropped (lib/own-traffic.ts). */
const visitorsOnly = <E,>(event: E): E | null => (isOwnTraffic() ? null : event);

/** Loads Vercel analytics after hydration so they stay off the critical path. */
export function VercelAnalyticsLazy() {
  // `?own=1` is read on arrival, before a later page drops it from the address
  useEffect(() => {
    isOwnTraffic();
  }, []);
  return (
    <>
      <SpeedInsights beforeSend={visitorsOnly} />
      <Analytics beforeSend={visitorsOnly} />
    </>
  );
}
