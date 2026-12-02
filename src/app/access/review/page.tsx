import type { Metadata } from "next";
import { readRequest } from "@/lib/vault/access";
import { vaultEntry } from "@/lib/vault/server";
import { ReviewForm } from "./ReviewForm";
import "../access.css";

/**
 * Arun's side: the button in a request email opens this. It shows who asked
 * and why, and takes one tap to answer. Opening it changes nothing, so a mail
 * client that previews links cannot approve anyone by accident.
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
      <div className="va__inner va__inner--narrow">
        <div className="vr">
          {claim === "expired" ? (
            <>
              <p className="ws-eyebrow">Request</p>
              <h1 className="vr__title">This request is over 30 days old</h1>
              <p className="vr__done">Ask them to request again from the gallery page, and a fresh email will come to you.</p>
            </>
          ) : !claim || !entry ? (
            <>
              <p className="ws-eyebrow">Request</p>
              <h1 className="vr__title">This review link does not work</h1>
              <p className="vr__done">It may have been cut short when it was copied. Open it again from the email.</p>
            </>
          ) : (
            <>
              <p className="ws-eyebrow">Request · {new Date(claim.t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}</p>
              <h1 className="vr__title">
                {claim.n} asks to see {entry.title}
              </h1>
              <dl className="vr__who">
                <dt>Email</dt>
                <dd>{claim.e}</dd>
                <dt>Note</dt>
                <dd>{claim.m || "No note."}</dd>
              </dl>
              <ReviewForm token={t!} name={claim.n} email={claim.e} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
