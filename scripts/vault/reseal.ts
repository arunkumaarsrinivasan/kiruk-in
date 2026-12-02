import { args, fail, privateRoot, privateSets, readLedger, readManifest, setsArg, writeLedger } from "./lib";
import { sealSet } from "./seal-set";

/**
 * npm run vault:reseal -- --set <id> | --all
 * A new content key, everything encrypted again, every grant dropped. This
 * is the full cut-off: no password given out before works afterwards.
 */
async function main() {
  const root = privateRoot();
  const known = privateSets(root);
  const a = args();
  if (!a.all && typeof a.set !== "string") fail("say which set: --set <id>, or --all. This drops every grant on it.");
  const sets = a.all ? known : setsArg(a.set, known);
  if (!sets.length) fail(`no sets in ${root}.`);

  const ledger = readLedger(root);
  for (const set of sets) {
    const dropped = readManifest(set)?.grants.length ?? 0;
    await sealSet(root, set, { freshKey: true });
    delete ledger[set];
    console.log(`  ${set}: new key, ${dropped} grant(s) dropped.`);
  }
  writeLedger(root, ledger);
  console.log("Done. Grant access again with npm run vault:grant.");
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
