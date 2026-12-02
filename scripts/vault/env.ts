import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { keyEnvName } from "../../src/lib/vault/private-root";
import { contentKey, fail, privateRoot, privateSets } from "./lib";

/**
 * npm run vault:env
 * Prints the environment variables the deployed site needs for access by
 * request: the link secret and each set's content key. Paste them into the
 * host's settings (Vercel → Project → Settings → Environment Variables).
 * They print to this terminal only; never paste them into a chat or a commit.
 */
function main() {
  const root = privateRoot();
  const secretFile = join(root, ".vault-secret");
  if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(32).toString("base64url"), { mode: 0o600 });
  const lines = [`VAULT_SECRET=${readFileSync(secretFile, "utf8").trim()}`];
  for (const set of privateSets(root)) {
    const key = contentKey(root, set);
    if (key) lines.push(`${keyEnvName(set)}=${key.toString("base64")}`);
  }
  if (lines.length < 2) fail("no sealed sets with a key. Run npm run vault:seal first.");

  console.log("Secret values for the host's environment settings (production). Keep them out of git and chats.\n");
  console.log(lines.join("\n"));
  console.log(
    [
      "",
      "Also set, once:",
      "  RESEND_API_KEY=<from resend.com → API Keys>",
      '  VAULT_MAIL_FROM="Arun <vault@your-verified-domain>"',
      "  VAULT_OWNER_EMAIL=<where requests should reach you>   (optional; defaults to the email in src/lib/identity.ts)",
      "",
      "Changing VAULT_SECRET cancels every emailed link at once. After vault:reseal, update the VAULT_KEY_ line.",
    ].join("\n"),
  );
}

main();
