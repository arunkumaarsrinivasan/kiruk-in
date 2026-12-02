import type { Metadata } from "next";
import Link from "next/link";
import { IDENTITY } from "@/lib/identity";
import { readRequest } from "@/lib/vault/access";
import { vaultEntry } from "@/lib/vault/server";
import { ReviewBoard } from "./ReviewForm";
import "../access.css";

/**
 * Arun's side: the button in a request email opens this. The same board the
 * visitor saw, from the other end: who asked and why, his decision, and the
 * file they would see. Opening it changes nothing, so a mail client that
 * previews links cannot approve anyone by accident.
 */

export const metadata: Metadata = {
  title: "Review a request",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const claim = readRequest(t);
  const entry = claim && claim !== "expired" ? vaultEntry(claim.s) : null;

  return (
    <div className="va">
      <div className="va__inner">
        <nav className="va__top" aria-label="Site">
          <Link className="va__home" href="/">
            {IDENTITY.name}
          </Link>
          <span className="va__crumb">A request for your vault</span>
        </nav>
        {claim === "expired" ? (
          <div className="va__plain">
            <h1 className="va__title">This request is over 30 days old</h1>
            <p className="va__lede">Ask them to request again from the gallery page, and a fresh email will come to you.</p>
          </div>
        ) : !claim || !entry ? (
          <div className="va__plain">
            <h1 className="va__title">This review link does not work</h1>
            <p className="va__lede">It may have been cut short when it was copied. Open it again from the email.</p>
          </div>
        ) : (
          <>
            <h1 className="va__title">
              {claim.n} asks to see {entry.title}
            </h1>
            <ReviewBoard
              token={t!}
              set={claim.s}
              title={entry.title}
              name={claim.n}
              email={claim.e}
              note={claim.m}
              askedOn={new Date(claim.t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}
            />
          </>
        )}
      </div>
    </div>
  );
}
