import { contentKey, privateRoot, privateSets, readLedger, readManifest, sealedSets } from "./lib";

/** npm run vault:list: every set, whether it is sealed here, and who holds a grant. */
function main() {
  const root = privateRoot();
  const ledger = readLedger(root);
  const sets = [...new Set([...privateSets(root), ...sealedSets()])].sort();
  console.log(`Private folder: ${root}`);
  if (!sets.length) {
    console.log("No sets yet.");
    return;
  }
  for (const set of sets) {
    const manifest = readManifest(set);
    const key = contentKey(root, set) ? "key on file" : "NO KEY on this machine";
    if (!manifest) {
      console.log(`\n${set}: not sealed in this checkout (${key}).`);
      continue;
    }
    console.log(`\n${set}: ${manifest.count} items, ${manifest.grants.length} grant(s), ${key}.`);
    const names = new Map((ledger[set] ?? []).map((entry) => [entry.id, entry]));
    for (const grant of manifest.grants) {
      const entry = names.get(grant.id);
      console.log(`  ${grant.id}  ${entry ? `${entry.created}  ${entry.name}` : "(not in the ledger: made on another machine)"}`);
      names.delete(grant.id);
    }
    for (const entry of names.values()) {
      console.log(`  ${entry.id}  ${entry.created}  ${entry.name}  (in the ledger, but not in this checkout's manifest)`);
    }
  }
}

main();
