import type { ReactNode } from "react";

/*
 * The vault as a small node graph on the atlas's pale ground: who asks,
 * who decides, and the work, joined by wires that show how far a request
 * has got. Laid out in a row on a wide screen and a column on a phone.
 */

export function Board({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="vx" role="group" aria-label={label}>
      {children}
    </div>
  );
}

/** A node: its name above it like a Figma frame's, a card below. */
export function Node({
  name,
  tag,
  kind = "card",
  children,
  wide,
}: {
  name: string;
  /** A short state beside the name: "waiting", "open until 2 Jan". */
  tag?: ReactNode;
  kind?: "card" | "person" | "frame";
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="vx-node" data-kind={kind} data-wide={wide || undefined}>
      <p className="vx-node__name">
        <span>{name}</span>
        {tag ? <span className="vx-node__tag">{tag}</span> : null}
      </p>
      <div className="vx-node__body">{children}</div>
    </div>
  );
}

/**
 * The line between two nodes. `idle` is dashed and grey: nothing has passed.
 * `live` carries a moving dot: something is on its way. `done` is solid.
 */
export function Wire({ state, label }: { state: "idle" | "live" | "done"; label?: string }) {
  return (
    <div className="vx-wire" data-state={state} aria-hidden>
      <span className="vx-wire__line" />
      {label ? <span className="vx-wire__label">{label}</span> : null}
    </div>
  );
}

/** A person as a node: a round mark with their initial, a name and a line of status. */
export function Person({ initial, name, line, pulse }: { initial: string; name: string; line: ReactNode; pulse?: boolean }) {
  return (
    <div className="vx-person">
      <span className="vx-person__mark" aria-hidden>
        {initial}
        {pulse ? <span className="vx-person__pulse" /> : null}
      </span>
      <span className="vx-person__words">
        <span className="vx-person__name">{name}</span>
        <span className="vx-person__line">{line}</span>
      </span>
    </div>
  );
}
