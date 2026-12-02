import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SET_ID, type VaultManifest } from "./format";

/**
 * What the server may say about a set before anyone unlocks it: that it is
 * there, and how many items it holds. Null when this build has no such set
 * (the encrypted files were not deployed with it).
 */
export function vaultSummary(set: string): { count: number } | null {
  if (!SET_ID.test(set)) return null;
  const file = join(process.cwd(), "public", "vault", set, "manifest.json");
  if (!existsSync(file)) return null;
  try {
    const manifest = JSON.parse(readFileSync(file, "utf8")) as VaultManifest;
    return { count: manifest.count };
  } catch {
    return null;
  }
}
