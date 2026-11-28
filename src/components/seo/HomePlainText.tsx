/**
 * The home page as plain words, for readers that don't run JavaScript.
 *
 * Every era's home is drawn by JavaScript (the 1970 tube is one canvas), and
 * React streams it inside a hidden block, so without JavaScript the page was
 * empty. This block is ordinary, visible text in the server HTML: the name,
 * the one line every profile quotes, and the work the home's card sort shows,
 * each linked to its own page. Once JavaScript runs, UntilHydrated drops it,
 * so visitors see the site exactly as before.
 *
 * Words come from src/lib/identity.ts and src/data/portfolio-data.ts only.
 */
import Link from "next/link";
import { portfolioData } from "@/data/portfolio-data";
import { getProjectCoverLabel } from "@/data/project-media";
import { IDENTITY, INTRODUCED_AT, PROFILE_PATH } from "@/lib/identity";
import { UntilHydrated } from "./UntilHydrated";

export function HomePlainText() {
  return (
    <UntilHydrated>
      <article className="mx-auto max-w-2xl px-4 py-8">
        <h1>{IDENTITY.name}</h1>
        <p>{IDENTITY.oneLiner}</p>
        <h2>Work</h2>
        <ul>
          {portfolioData.projects.map((p) => (
            <li key={p.id}>
              <Link href={`/work/${p.id}`}>{getProjectCoverLabel(p.id, p.title)}</Link> ({p.role}): {p.description}
            </li>
          ))}
        </ul>
        <p>
          <Link href="/work">All work</Link> · <Link href={PROFILE_PATH}>About {IDENTITY.name}</Link> ·{" "}
          <Link href="/contact">Contact</Link> · <a href={`mailto:${IDENTITY.email}`}>{IDENTITY.email}</a>
        </p>
        <p>
          <a href={INTRODUCED_AT} rel="me">On portfolios.here</a>
        </p>
      </article>
    </UntilHydrated>
  );
}
