import { args, fail, privateRoot, privateSets, setsArg } from "./lib";
import { sealSet } from "./seal-set";

/** npm run vault:seal [-- --set <id>]: encrypt every private set into public/vault/. */
async function main() {
  const root = privateRoot();
  const known = privateSets(root);
  if (!known.length) fail(`no sets in ${root}. Make a folder there named after the project id and put the pictures in it.`);
  const sets = setsArg(args().set, known);
  console.log(`Sealing from ${root}`);
  for (const set of sets) await sealSet(root, set);
  console.log("Done. public/vault/ holds only encrypted files and the manifest.");
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
