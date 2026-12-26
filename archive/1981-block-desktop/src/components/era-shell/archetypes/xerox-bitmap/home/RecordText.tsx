/**
 * What a record says, as real text. Each window of the 1981 home prints this on
 * its paper; a record's own interface goes round it as the windows are built.
 */

import {
  BEATS,
  CARDS,
  EMPATHY_MAP,
  IMPACT_METRICS,
  SORTS,
  TIMELINE,
  USABILITY_TEST,
  WHY_KIRUK,
  type RecordId,
} from "../../terminal/home/home-model";

function Why() {
  return (
    <>
      <p className="bk-lead">{WHY_KIRUK.hook}</p>
      <p>{WHY_KIRUK.pain}</p>
      <p>{WHY_KIRUK.bridge}</p>
      <p className="bk-lead">{WHY_KIRUK.tagline}</p>
    </>
  );
}

function About() {
  return (
    <ol className="bk-rows">
      {BEATS.map((b) => (
        <li key={b.id}>
          <h4>
            <span>{b.period}</span> {b.title}
          </h4>
          <p className="bk-by">{b.place}</p>
          <p>{b.read}</p>
        </li>
      ))}
    </ol>
  );
}

function Empathy() {
  return (
    <div className="bk-quarters">
      <section>
        <h4>Says</h4>
        <p>“{EMPATHY_MAP.says.quote}”</p>
        <p className="bk-by">{EMPATHY_MAP.says.skills.join(", ")}</p>
      </section>
      <section>
        <h4>Thinks</h4>
        <ul>
          {EMPATHY_MAP.thinks.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
      <section>
        <h4>Does</h4>
        <p>{EMPATHY_MAP.does.join(", ")}</p>
      </section>
      <section>
        <h4>Feels</h4>
        <ul>
          {EMPATHY_MAP.feels.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Journey() {
  return (
    <ol className="bk-rows">
      {TIMELINE.map((n) => (
        <li key={n.year}>
          <h4>
            <span>{n.year}</span> {n.position}
          </h4>
          <p className="bk-by">
            {n.phase} · {n.org}
          </p>
          <p>{n.detail}</p>
        </li>
      ))}
    </ol>
  );
}

function Impact() {
  return (
    <ul className="bk-rows bk-figures">
      {IMPACT_METRICS.slice(0, 8).map((m) => (
        <li key={m.id}>
          <strong>{m.value}</strong>
          <div>
            <h4>{m.label}</h4>
            {m.context ? <p className="bk-by">{m.context}</p> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Sort() {
  return (
    <>
      {SORTS[0].groups.map((g) => {
        const cards = CARDS.filter((c) => c.kind === g);
        return (
          <section key={g}>
            <h4>
              <span>{cards.length}</span> {g}
            </h4>
            <ul className="bk-links">
              {cards.map((c) => (
                <li key={c.id}>
                  <a href={`/work/${c.id}`}>{c.short}</a>
                  <span className="bk-by">{c.place}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function Test() {
  return (
    <>
      <p className="bk-lead">{USABILITY_TEST.task}</p>
      <p>{USABILITY_TEST.taskBody}</p>
      <ul>
        {USABILITY_TEST.successMetrics.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <ul className="bk-links">
        {USABILITY_TEST.channels.map((ch) => {
          const away = ch.href.startsWith("http");
          return (
            <li key={ch.label}>
              <a href={ch.href} target={away ? "_blank" : undefined} rel={away ? "noopener noreferrer" : undefined}>
                {ch.label}
              </a>
              <span className="bk-by">{ch.value}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

const TEXT: Record<RecordId, () => React.JSX.Element> = {
  why: Why,
  about: About,
  empathy: Empathy,
  journey: Journey,
  impact: Impact,
  sort: Sort,
  test: Test,
};

export function RecordText({ id }: { id: RecordId }) {
  const Body = TEXT[id];
  return <Body />;
}
