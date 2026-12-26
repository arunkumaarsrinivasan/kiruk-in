/**
 * A list of pages as plain links in the server HTML, visually hidden. Read's
 * home and the making map are drawn as dials in the browser, so without
 * JavaScript (GPTBot, ClaudeBot, PerplexityBot) they had almost no words and
 * no links to follow. This is the same index underneath, for those readers
 * and for screen readers.
 */
export type IndexTextSection = {
  title: string;
  blurb?: string;
  href?: string;
  pages: { title: string; href?: string; summary?: string }[];
};

export function IndexText({ heading, intro, sections }: { heading: string; intro?: string; sections: IndexTextSection[] }) {
  return (
    <section className="sr-only" aria-label={heading}>
      <h2>{heading}</h2>
      {intro ? <p>{intro}</p> : null}
      {sections.map((s) => (
        <div key={s.title}>
          <h3>{s.href ? <a href={s.href}>{s.title}</a> : s.title}</h3>
          {s.blurb ? <p>{s.blurb}</p> : null}
          <ul>
            {s.pages.map((p) => (
              <li key={`${p.title}-${p.href ?? ""}`}>
                {p.href ? <a href={p.href}>{p.title}</a> : p.title}
                {p.summary ? `: ${p.summary}` : ""}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
