import type { ReactNode } from "react";
import { vaultSummary } from "@/lib/vault/server";
import { VaultGallery, type LinkState } from "./VaultGallery";

/**
 * The MDX tag for a private gallery:
 *
 *   <Vault set="hp-print-ai" title="…">why it is locked, how to ask</Vault>
 *
 * `set` is the project id the pictures belong to. The pictures are encrypted
 * files under public/vault/<set>/, decrypted in the visitor's browser once
 * Arun has approved their request, or with a password he gave them
 * (docs/WORK_VAULT.md).
 */
export function Vault({
  set,
  title = "Private gallery",
  kinds,
  link,
  children,
}: {
  set: string;
  title?: string;
  /** What is inside, in neutral words: "flows and sections, components, brand". */
  kinds?: string;
  /** Set by the viewing page when an access link did not open. */
  link?: LinkState;
  children?: ReactNode;
}) {
  return (
    <VaultGallery set={set} title={title} kinds={kinds} count={vaultSummary(set)?.count ?? null} link={link ?? null}>
      {children}
    </VaultGallery>
  );
}
