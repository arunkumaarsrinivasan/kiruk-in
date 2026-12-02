import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { REPO, args, fail, privateRoot, readLedger, readManifest, sealedSets, setsArg, writeLedger, writeManifest } from "./lib";

/**
 * npm run vault:revoke -- --link <id>
 *   Stops an emailed access link. The id is on the review page after
 *   approving. It goes in src/data/vault-revoked.json, which ships with the
 *   site, so it takes effect on the next deploy.
 *
 * npm run vault:revoke -- --name "<label>" [--set <id>]   (or --id <grant id>)
 *   Takes a password grant out of the manifest.
 *
 * Neither takes back what was already seen.
 */
function revokeLink(id: string) {
  if (!/^[0-9a-f]{12}$/.test(id)) fail(`"${id}" is not a link id. It is the 12 characters shown after approving.`);
  const file = join(REPO, "src", "data", "vault-revoked.json");
  const list = JSON.parse(readFileSync(file, "utf8")) as string[];
  if (list.includes(id)) {
    console.log(`Link ${id} is already revoked.`);
    return;
  }
  list.push(id);
  writeFileSync(file, `${JSON.stringify(list, null, 2)}\n`);
  console.log(`Link ${id} revoked in src/data/vault-revoked.json. Commit and deploy for it to take effect.`);
}

function main() {
  const a = args();
  if (typeof a.link === "string") return revokeLink(a.link.trim());
  const name = typeof a.name === "string" ? a.name.trim().toLowerCase() : "";
  const id = typeof a.id === "string" ? a.id.trim() : "";
  if (!name && !id) fail('say what to revoke: --link <id> for an emailed link, or --name "<label>" / --id <grant id> for a password.');

  const root = privateRoot();
  const ledger = readLedger(root);
  let removed = 0;
  for (const set of setsArg(a.set, sealedSets())) {
    const manifest = readManifest(set);
    if (!manifest) continue;
    const ids = new Set<string>(id ? [id] : []);
    for (const entry of ledger[set] ?? []) if (name && entry.name.toLowerCase() === name) ids.add(entry.id);
    const before = manifest.grants.length;
    manifest.grants = manifest.grants.filter((g) => !ids.has(g.id));
    if (manifest.grants.length !== before) writeManifest(manifest);
    const gone = before - manifest.grants.length;
    if (ledger[set]) {
      ledger[set] = ledger[set].filter((entry) => !ids.has(entry.id));
      if (!ledger[set].length) delete ledger[set];
    }
    if (gone) console.log(`  ${set}: ${gone} grant(s) removed, ${manifest.grants.length} left.`);
    removed += gone;
  }
  writeLedger(root, ledger);
  if (!removed) fail("no matching grant in this checkout's manifests. See npm run vault:list.");
  console.log("Done. Deploy public/vault/ for it to take effect. To cut off someone who already unlocked, use vault:reseal.");
}

main();
