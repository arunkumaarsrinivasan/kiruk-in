import type { ReactNode } from "react";
import { vaultSummary } from "@/lib/vault/server";
import { VaultGallery } from "./VaultGallery";

/**
 * The MDX tag for a private gallery:
 *
 *   <Vault set="hp-print-ai" title="…">why it is locked, how to ask</Vault>
 *
 * `set` is the project id the pictures belong to. The pictures are encrypted
 * files under public/vault/<set>/ and are only ever decrypted in the
 * visitor's browser (docs/WORK_VAULT.md). The server knows the item count
 * and nothing else.
 */
export function Vault({
  set,
  title = "Private gallery",
  kinds,
  children,
}: {
  set: string;
  title?: string;
  /** What is inside, in neutral words: "flows and sections, components, brand". */
  kinds?: string;
  children?: ReactNode;
}) {
  return (
    <VaultGallery set={set} title={title} kinds={kinds} count={vaultSummary(set)?.count ?? null}>
      {children}
    </VaultGallery>
  );
}
