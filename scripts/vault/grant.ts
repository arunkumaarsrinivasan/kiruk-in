import {
  args,
  contentKey,
  fail,
  passwordProblem,
  privateRoot,
  readHidden,
  readLedger,
  readManifest,
  sealedSets,
  setsArg,
  unwrapKey,
  wrapKey,
  writeLedger,
  writeManifest,
} from "./lib";

/**
 * npm run vault:grant -- --name "<label>" [--set <id>[,<id>]]
 * Asks for a password without showing it and adds one grant to each set.
 * The label stays in the private ledger; the manifest gets a random id.
 */
async function main() {
  const a = args();
  const name = typeof a.name === "string" ? a.name.trim() : "";
  if (!name) fail('give the grant a label: --name "Priya at Acme".');

  const root = privateRoot();
  const sets = setsArg(a.set, sealedSets());
  if (!sets.length) fail("nothing is sealed yet. Run npm run vault:seal first.");

  const ledger = readLedger(root);
  for (const set of sets) {
    if (!contentKey(root, set)) fail(`no key on file for "${set}" in ${root}. Seal it on this machine first.`);
    if (ledger[set]?.some((g) => g.name.toLowerCase() === name.toLowerCase())) {
      fail(`"${name}" already has a grant on "${set}". Revoke it first, or pick another label.`);
    }
  }

  const interactive = process.stdin.isTTY;
  let password = "";
  for (;;) {
    password = await readHidden(`Password for "${name}" (hidden): `);
    const problem = passwordProblem(password, name);
    if (problem) {
      console.error(`Refused: ${problem}`);
      if (!interactive) process.exit(1);
      continue;
    }
    const again = interactive ? await readHidden("Type it again: ") : password;
    if (again === password) break;
    console.error("The two did not match.");
  }

  const created = new Date().toISOString().slice(0, 10);
  for (const set of sets) {
    const manifest = readManifest(set);
    const key = contentKey(root, set);
    if (!manifest || !key) continue;
    const grant = wrapKey(set, key, password);
    // prove the grant opens before it is written
    if (!unwrapKey(manifest, grant, password)?.equals(key)) fail(`the new grant for "${set}" did not open. Nothing was written.`);
    manifest.grants.push(grant);
    writeManifest(manifest);
    (ledger[set] ??= []).push({ id: grant.id, name, created });
    console.log(`  ${set}: grant ${grant.id} added for "${name}" (${manifest.grants.length} in all).`);
  }
  writeLedger(root, ledger);
  console.log("Done. Deploy public/vault/ for it to take effect, and send the password by a private channel.");
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
