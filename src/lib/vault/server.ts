import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getWorkCases } from "@/lib/content/work";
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

/**
 * Where a set appears: the case that holds its <Vault> tag, the title given
 * there and the project it belongs to. The emails and the viewing page use it.
 */
export function vaultEntry(set: string): { title: string; project: string; readHref: string } | null {
  if (!SET_ID.test(set)) return null;
  for (const entry of getWorkCases()) {
    for (const m of entry.body.matchAll(/<Vault\b([^>]*)>/g)) {
      const attrs = m[1];
      if (attrs.match(/\bset="([^"]*)"/)?.[1] !== set) continue;
      const title = attrs.match(/\btitle="([^"]*)"/)?.[1] ?? "Private gallery";
      const project = [entry.frontmatter.project, ...(entry.frontmatter.also ?? [])].includes(set) ? set : entry.frontmatter.project;
      return { title, project, readHref: `/work/${project}/read` };
    }
  }
  return null;
}
