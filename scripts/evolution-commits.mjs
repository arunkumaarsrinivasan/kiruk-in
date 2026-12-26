/**
 * Writes src/components/making/evolution/commits.json: every commit on main that
 * changed the site itself, oldest first, as [hash, date, subject, added, removed].
 * Merges, lockfiles, binaries and generated media are left out, so a line count
 * is a count of written lines. Run it again to bring the page up to date:
 *
 *   node scripts/evolution-commits.mjs [ref]
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const ref = process.argv[2] ?? "main";
const OUT = "src/components/making/evolution/commits.json";
const log = execFileSync(
  "git",
  ["log", ref, "--reverse", "--no-merges", "--date=format:%Y-%m-%d", "--format=@%h|%ad|%s", "--numstat", "--", ".", ":!package-lock.json", ":!public", ":!docs/era-pov"],
  { encoding: "utf8", maxBuffer: 1 << 28 },
);

const rows = [];
for (const line of log.split(/\r?\n/)) {
  if (line.startsWith("@")) {
    const [hash, date, ...subject] = line.slice(1).split("|");
    rows.push([hash, date, subject.join("|"), 0, 0]);
  } else if (line.trim()) {
    const [added, removed] = line.split("\t");
    if (added === "-") continue;
    const row = rows[rows.length - 1];
    row[3] += Number(added);
    row[4] += Number(removed);
  }
}
writeFileSync(OUT, `[\n${rows.map((r) => `  ${JSON.stringify(r)}`).join(",\n")}\n]\n`);
console.log(`${rows.length} commits, ${rows[0][1]} to ${rows.at(-1)[1]} → ${OUT}`);
