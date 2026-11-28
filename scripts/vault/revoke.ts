import { args, fail, privateRoot, readLedger, readManifest, sealedSets, setsArg, writeLedger, writeManifest } from "./lib";

/**
 * npm run vault:revoke -- --name "<label>" [--set <id>]   (or --id <grant id>)
 * Takes a grant out of the manifest, so that password stops opening the set
 * once the change is deployed. It does not take back what was already seen.
 */
function main() {
  const a = args();
  const name = typeof a.name === "string" ? a.name.trim().toLowerCase() : "";
  const id = typeof a.id === "string" ? a.id.trim() : "";
  if (!name && !id) fail('say whose grant: --name "<label>", or --id <grant id> from vault:list.');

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
