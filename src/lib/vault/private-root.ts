import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";

/**
 * The private folder: originals, set.json files, content keys, the link
 * secret and the grant ledger. It sits beside the main checkout, outside
 * every worktree, so nothing in it can be committed and removing a worktree
 * does not lose it. `VAULT_SRC` points it elsewhere.
 *
 * Used by the vault commands, and by the dev server when the keys are not in
 * the environment. A deployed site never reads it.
 */
export function privateRoot(cwd = process.cwd()): string {
  if (process.env.VAULT_SRC) return resolve(process.env.VAULT_SRC);
  let checkout = cwd;
  try {
    // In a worktree this is the main checkout's .git, not the worktree's.
    const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (common) checkout = dirname(common);
  } catch {
    // not a git checkout: fall back to the folder beside this one
  }
  return resolve(checkout, "..", "work-private");
}

/** `hp-print-ai` → `VAULT_KEY_HP_PRINT_AI` */
export const keyEnvName = (set: string) => `VAULT_KEY_${set.toUpperCase().replace(/-/g, "_")}`;
