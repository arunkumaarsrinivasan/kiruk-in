import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Vault } from "@/components/work-vault/Vault";
import type { LinkState } from "@/components/work-vault/VaultGallery";
import { IDENTITY } from "@/lib/identity";
import { vaultEntry } from "@/lib/vault/server";
import "../access.css";

/**
 * Where an access link lands: the one gallery it opens, on a quiet page,
 * with the full case a click away. Visitors who have not asked can ask here too.
 */

export const metadata: Metadata = {
  title: "Private gallery",
  robots: { index: false, follow: false },
};

const LINK_STATES = new Set(["expired", "revoked", "invalid"]);

export default async function AccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ set: string }>;
  searchParams: Promise<{ link?: string }>;
}) {
  const { set } = await params;
  const { link } = await searchParams;
  const entry = vaultEntry(set);
  if (!entry) notFound();

  return (
    <div className="va">
      <div className="va__inner">
        <nav className="va__top" aria-label="Site">
          <Link className="va__home" href="/">
            {IDENTITY.name}
          </Link>
          <Link className="va__link" href={entry.readHref}>
            Read the full case
          </Link>
        </nav>
        <Vault set={set} title={entry.title} link={link && LINK_STATES.has(link) ? (link as LinkState) : null}>
          <p>These screens are under NDA, so they are shared one person at a time. Ask for access here and Arun will reply by email.</p>
        </Vault>
      </div>
    </div>
  );
}
