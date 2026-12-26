/**
 * What a record says, as real text. Each room of the 1981 home prints this on
 * its landing; a room's own interface goes round it as the rooms are built.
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
      <p className="sw-lead">{WHY_KIRUK.hook}</p>
      <p>{WHY_KIRUK.pain}</p>
      <p>{WHY_KIRUK.bridge}</p>
      <p className="sw-lead">{WHY_KIRUK.tagline}</p>
    </>
  );
}

function About() {
  return (
    <ol className="sw-rows">
      {BEATS.map((b) => (
        <li key={b.id}>
          <h4>
            <span>{b.period}</span> {b.title}
          </h4>
          <p className="sw-by">{b.place}</p>
          <p>{b.read}</p>
        </li>
      ))}
    </ol>
  );
}

function Empathy() {
  return (
    <div className="sw-quarters">
      <section>
        <h4>Says</h4>
        <p>“{EMPATHY_MAP.says.quote}”</p>
        <p className="sw-by">{EMPATHY_MAP.says.skills.join(", ")}</p>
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
    <ol className="sw-rows">
      {TIMELINE.map((n) => (
        <li key={n.year}>
          <h4>
            <span>{n.year}</span> {n.position}
          </h4>
          <p className="sw-by">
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
    <ul className="sw-rows sw-figures">
      {IMPACT_METRICS.slice(0, 8).map((m) => (
        <li key={m.id}>
          <strong>{m.value}</strong>
          <div>
            <h4>{m.label}</h4>
            {m.context ? <p className="sw-by">{m.context}</p> : null}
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
            <ul className="sw-links">
              {cards.map((c) => (
                <li key={c.id}>
                  <a href={`/work/${c.id}`}>{c.short}</a>
                  <span className="sw-by">{c.place}</span>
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
      <p className="sw-lead">{USABILITY_TEST.task}</p>
      <p>{USABILITY_TEST.taskBody}</p>
      <ul>
        {USABILITY_TEST.successMetrics.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <ul className="sw-links">
        {USABILITY_TEST.channels.map((ch) => {
          const away = ch.href.startsWith("http");
          return (
            <li key={ch.label}>
              <a href={ch.href} target={away ? "_blank" : undefined} rel={away ? "noopener noreferrer" : undefined}>
                {ch.label}
              </a>
              <span className="sw-by">{ch.value}</span>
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
