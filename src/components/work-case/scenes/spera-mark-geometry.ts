/*
 * The Spera mark's construction, in board units. Copied from spera-v2
 * (apps/web/lib/bts/mark-making.ts and mark-geometry.ts), which reads it off
 * the Logo Process board: the swallow study turned 39.76°, five loops traced
 * over it, and the shipped mark fitted to the traced circle. Nothing here is
 * redrawn, and every measure printed in the scene is computed from the loop
 * paths below, the way Spera's own chapter does it.
 */

export type LoopId = "circle" | "body" | "upperWing" | "lowerWing" | "tail";

/** The traced circle: the mark's outline. */
export const CIRCLE = { cx: 623.329, cy: 835.076, r: 403.383 } as const;

/** The five loops as traced on the board, in drawing order. Each is four Bézier curves. */
export const LOOPS: ReadonlyArray<{ id: LoopId; name: string; d: string; width: number }> = [
  {
    id: "circle",
    name: "Circle",
    width: 20,
    d: "M623.329 1238.46C846.112 1238.46 1026.71 1057.86 1026.71 835.076C1026.71 612.294 846.112 431.693 623.329 431.693C400.546 431.693 219.945 612.294 219.945 835.076C219.945 1057.86 400.546 1238.46 623.329 1238.46Z",
  },
  {
    id: "body",
    name: "Body",
    width: 20,
    d: "M1073.07 568.256C1054.16 528.243 892.653 554.432 727.472 640.442C562.29 726.451 545.313 850.056 549.74 859.991C551.632 864.245 651.558 897.815 816.715 811.806C981.872 725.796 1090.76 605.69 1073.07 568.256Z",
  },
  {
    id: "upperWing",
    name: "Upper wing",
    width: 20,
    d: "M425.823 870.313C558.95 811.819 643.674 711.604 615.058 646.477C586.442 581.35 455.323 575.972 322.196 634.467C189.069 692.961 104.346 793.176 132.962 858.303C161.577 923.43 292.696 928.807 425.823 870.313Z",
  },
  {
    id: "lowerWing",
    name: "Lower wing",
    width: 20,
    d: "M676.728 1154.46C795.944 1071.2 859.568 956.425 818.837 898.103C778.106 839.782 648.443 859.998 529.228 943.256C410.012 1026.52 346.388 1141.29 387.119 1199.61C427.85 1257.93 557.512 1237.72 676.728 1154.46Z",
  },
  {
    id: "tail",
    name: "Tail",
    width: 10,
    d: "M226.969 1043.48C237.145 1065 324.032 1050.9 412.867 1004.64C501.702 958.385 510.859 891.88 508.478 886.557C507.464 884.27 453.708 866.211 364.861 912.48C276.014 958.749 217.479 1023.34 226.969 1043.48Z",
  },
];

/** The study under the loops: a square, pivoted at its top-left corner and turned on the board. */
export const SKETCH = { size: 1088.1, pivot: { x: 701.308, y: 0 }, turn: 39.76 } as const;

/** Where the sketch's centre lands after the turn. */
export const SKETCH_CENTER = (() => {
  const t = (SKETCH.turn * Math.PI) / 180;
  const h = SKETCH.size / 2;
  return { x: SKETCH.pivot.x + h * Math.cos(t) - h * Math.sin(t), y: SKETCH.pivot.y + h * Math.sin(t) + h * Math.cos(t) };
})();

/** The shipped mark (733 × 700, public/work/spera-platform/spera-logo-gold.svg), path by path. */
export const MARK_PATHS: readonly string[] = [
  "M82.7373 176.068C198.302 125.303 312.118 129.977 336.955 186.511C361.791 243.045 288.242 330.022 172.677 380.771C112.227 407.328 52.2606 418.708 5.25255 415.44C2.60976 415.256 0.465989 417.593 1.00662 420.187C1.05703 420.428 1.10787 420.67 1.15914 420.911C7.06244 449.707 40.6093 462.924 64.5337 445.849C79.7374 434.998 97.8068 423.89 118.989 412.846C196.976 372.233 249.883 370.953 271.435 373.75C273.803 374.057 275.996 372.401 276.33 370.036C280.613 339.725 308.76 260.06 420.712 197.974C486.677 161.417 552.08 136.346 603.689 123.946C606.621 123.242 607.785 119.688 605.78 117.435C541.643 45.3878 448.197 0 344.146 0C206.568 0 87.5239 79.342 30.2742 194.764C28.5185 198.303 32.4968 201.85 35.91 199.859C51.0437 191.034 66.6787 183.09 82.7373 176.068Z",
  "M495.892 333.871C386.205 394.777 310.991 390.563 285.497 384.96C283.248 384.466 280.982 385.831 280.34 388.043C273.639 411.117 247.037 462.48 166.671 504.379C157.28 509.282 148.273 513.779 139.651 517.87C97.197 538.06 90.6388 595.973 127.564 625.08C127.911 625.354 128.423 625.13 128.447 624.689C131.429 571.417 182.488 499.375 262.233 443.615C365.63 371.31 478.094 353.75 513.427 404.389C548.759 455.028 493.586 554.702 390.184 626.997C350.86 654.494 310.224 674.066 273.04 684.988C269.022 686.168 269.063 691.999 273.165 692.842C315.073 701.453 359.715 702.568 405.638 694.697C550.105 669.927 663.69 556.259 688.432 411.631C700.622 340.342 691.261 272.122 665.817 212.413C664.692 209.773 661.232 209.193 659.252 211.269C622.071 250.26 565.092 295.447 495.892 333.871Z",
  "M732.224 113.214L705.129 150.092C705.005 150.259 704.826 150.376 704.625 150.424C704.424 150.471 704.213 150.446 704.029 150.352C703.845 150.258 703.699 150.101 703.616 149.909C703.534 149.717 703.521 149.502 703.58 149.301C706.251 140.583 707.319 131.176 702.57 124.776C695.957 115.83 681.138 116.951 681.202 115.429C681.234 114.184 691.127 112.77 731.524 111.79C731.686 111.792 731.845 111.839 731.982 111.926C732.12 112.014 732.231 112.138 732.304 112.285C732.376 112.432 732.407 112.597 732.393 112.761C732.379 112.925 732.32 113.082 732.224 113.214V113.214Z",
  "M240.18 140.969C310.881 133.007 382.215 148.881 442.868 186.072C398.945 206.747 360.5 235.5 327 271.5L325.379 261C328.282 256.51 330.417 251.831 332.487 246.902C335.713 239.224 347.928 210.116 335.411 184.25C325.976 164.749 307.1 156.83 293.132 150.754C272.5 142.5 253.5 140.969 240.18 140.969Z",
  "M514.743 483.732C514.871 483.774 536.997 447.101 539.861 393.477C541.246 366.715 537.357 339.951 529 314.5C517.119 322.165 504 329 489.918 337.365C466.997 349.274 443.507 360.373 419 368.5L408.509 378.909C418.878 377.036 429.387 376.049 439.922 375.958C455.421 375.824 468.712 375.712 483.714 382.063C489.822 384.653 500.399 389.234 509.564 400.091C511.349 402.204 520.306 413.115 523.427 431.052C527 460 514.647 483.694 514.743 483.732Z",
];

/** Places the 733 × 700 mark on the traced circle. */
export const MARK_PLACE = "translate(227.322 431.117) scale(1.15252)";

/** The mark's paths by reading: the two crescents are the moon; the small three are the rocket's nose and fins. */
export const MARK_ROLES = { moon: [0, 1], rocket: [2, 3, 4] } as const;

/* ── measures, computed from the loops ───────────────────── */

interface Measure {
  long: number;
  short: number;
  /** Long axis, degrees above horizontal. */
  rise: number;
  center: readonly [number, number];
}

/** A loop sampled at even arc length (absolute `M … C … Z` paths only). */
function track(d: string): Array<readonly [number, number]> {
  const nums = (d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
  const dense: Array<[number, number]> = [];
  let px = nums[0];
  let py = nums[1];
  for (let i = 2; i + 5 < nums.length; i += 6) {
    const [b1x, b1y, b2x, b2y, cx, cy] = nums.slice(i, i + 6);
    for (let k = 0; k < 64; k++) {
      const t = k / 64;
      const u = 1 - t;
      dense.push([
        u * u * u * px + 3 * u * u * t * b1x + 3 * u * t * t * b2x + t * t * t * cx,
        u * u * u * py + 3 * u * u * t * b1y + 3 * u * t * t * b2y + t * t * t * cy,
      ]);
    }
    px = cx;
    py = cy;
  }
  dense.push([px, py]);
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const total = cum[cum.length - 1];
  const out: Array<readonly [number, number]> = [];
  let j = 0;
  for (let n = 0; n < 240; n++) {
    const target = (total * n) / 239;
    while (j < cum.length - 2 && cum[j + 1] < target) j++;
    const r = (target - cum[j]) / (cum[j + 1] - cum[j] || 1);
    out.push([dense[j][0] + (dense[j + 1][0] - dense[j][0]) * r, dense[j][1] + (dense[j + 1][1] - dense[j][1]) * r]);
  }
  return out;
}

/** Principal axes from the track's second moments. */
function measure(d: string): Measure {
  const pts = track(d);
  let cx = 0;
  let cy = 0;
  for (const [x, y] of pts) {
    cx += x;
    cy += y;
  }
  cx /= pts.length;
  cy /= pts.length;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const [x, y] of pts) {
    sxx += (x - cx) ** 2;
    syy += (y - cy) ** 2;
    sxy += (x - cx) * (y - cy);
  }
  const theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const ux = Math.cos(theta);
  const uy = Math.sin(theta);
  let lo = Infinity;
  let hi = -Infinity;
  let slo = Infinity;
  let shi = -Infinity;
  for (const [x, y] of pts) {
    const along = ux * (x - cx) + uy * (y - cy);
    const across = -uy * (x - cx) + ux * (y - cy);
    lo = Math.min(lo, along);
    hi = Math.max(hi, along);
    slo = Math.min(slo, across);
    shi = Math.max(shi, across);
  }
  let rise = (Math.atan2(-uy, ux) * 180) / Math.PI;
  if (rise < 0) rise += 180;
  return { long: hi - lo, short: shi - slo, rise, center: [cx, cy] };
}

export const MEASURES = Object.fromEntries(LOOPS.map((l) => [l.id, measure(l.d)])) as Record<LoopId, Measure>;

/** The mark's unit: the tail loop's long axis. */
const UNIT = MEASURES.tail.long;
const u = (board: number) => (board / UNIT).toFixed(2);

/** What the plate prints beside each loop. */
export const LOOP_NOTES: Record<LoopId, string> = {
  circle: `${u(CIRCLE.r * 2)}u across`,
  body: `${u(MEASURES.body.long)}u × ${u(MEASURES.body.short)}u`,
  upperWing: `${u(MEASURES.upperWing.long)}u × ${u(MEASURES.upperWing.short)}u`,
  lowerWing: `the upper, turned ${(MEASURES.lowerWing.rise - MEASURES.upperWing.rise).toFixed(1)}°`,
  tail: `1u, the body at ${(MEASURES.tail.long / MEASURES.body.long).toFixed(2)}`,
};

/** Where each loop's number sits on the drawing. */
export function numberAt(id: LoopId): readonly [number, number] {
  if (id === "circle") {
    const a = (230 * Math.PI) / 180;
    return [CIRCLE.cx + CIRCLE.r * 0.86 * Math.cos(a), CIRCLE.cy + CIRCLE.r * 0.86 * Math.sin(a)];
  }
  return MEASURES[id].center;
}
