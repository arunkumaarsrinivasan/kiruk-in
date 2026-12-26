/**
 * Checks of the live site are not visitors.
 *
 * Vercel scores whatever reports to it, and this site has few visits a day: on
 * 2026-12-24 one audit from an automated, half-hidden browser took the score from
 * 99 to 59 with no deploy. A scripted browser is left out by itself. A browser of
 * one's own opts out once with `?own=1` on any page (`?own=0` counts it again).
 * It never looks at speed, so a real visitor's slow page is always counted.
 */
const KEY = "kiruk-own";

export function isOwnTraffic(): boolean {
  if (navigator.webdriver || /HeadlessChrome|Electron|Claude/i.test(navigator.userAgent)) return true;
  try {
    const asked = new URLSearchParams(window.location.search).get("own");
    if (asked === "1") localStorage.setItem(KEY, "1");
    if (asked === "0") localStorage.removeItem(KEY);
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
