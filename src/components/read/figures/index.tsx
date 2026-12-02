/**
 * Figures for Read pages, in the page's own reading type (2026-12-03).
 *
 * They replace mdxcn's text-drawn figures on Read pages only: the same MDX
 * (a Markdown list or table inside the tag, a title), so no content changes,
 * but drawn the way the eye reads, not the way a terminal prints.
 *
 * - The body face, never mono; sizes from the reading type (read.css).
 * - No frames, dashed rules, brackets or box-drawing glyphs: lines are drawn,
 *   numbers are set large, labels are sentence case.
 * - The figure's title is a plain label above it, like a caption that comes first.
 * - Bold in the Markdown marks the item that matters (the accent); italic marks
 *   one still to come (receded).
 *
 * Every figure renders whole on the server. When the page is read inside the
 * eye, figures.ts draws each one in as it reaches the middle of the eye.
 */
import type { CSSProperties, ReactNode } from "react";
import {
  firstToken,
  hasHost,
  itemParts,
  itemText,
  listItems,
  nestedList,
  paragraphsOf,
  splitDash,
  splitLabel,
  tableOf,
  textOf,
} from "@/registry/default/graph-frame/graph-frame";
import "./figures.css";

type State = "done" | "now" | "next";

const stateOf = (content: ReactNode): State =>
  hasHost(content, ["strong", "b"]) ? "now" : hasHost(content, ["em", "i"]) ? "next" : "done";

const contentOf = (item: unknown): ReactNode => (item as { props: { children?: ReactNode } }).props.children;

const at = (i: number) => ({ "--i": i }) as CSSProperties;

function Fig({ kind, title, wide, children }: { kind: string; title?: string; wide?: boolean; children: ReactNode }) {
  return (
    <figure className={`rf rf--${kind}${wide ? " rf--wide" : ""}`} data-rf-kind={kind}>
      {title ? <figcaption className="rf-title">{title}</figcaption> : null}
      {children}
    </figure>
  );
}

/* ---------- a timeline: one drawn line, one dot per moment ---------- */

export function GraphTimeline({ title, children }: { title?: string; children?: ReactNode }) {
  const events = listItems(children).map((item) => {
    const { head, body } = itemParts(item);
    const text = textOf(head).replace(/\s+/g, " ").trim();
    const { label: date, rest } = splitLabel(text);
    const { label, rest: aside } = splitDash(rest || date);
    return { date: rest ? date : "", label, note: body.length > 0 ? body : aside || undefined, state: stateOf(head) };
  });
  return (
    <Fig kind="timeline" title={title}>
      <ol className="rf-tl" role="list">
        {events.map((e, i) => (
          <li key={i} className="rf-tl__item" data-state={e.state} style={at(i)}>
            <span className="rf-tl__dot" aria-hidden />
            {e.date ? <span className="rf-tl__when">{e.date}</span> : null}
            <span className="rf-tl__what">
              <span className="rf-tl__label">{e.label}</span>
              {e.note ? <span className="rf-note">{e.note}</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </Fig>
  );
}

/* ---------- steps: a numbered method, the number set like a page number ---------- */

export function Steps({ title, children }: { title?: string; children?: ReactNode }) {
  const steps = listItems(children).map((item) => {
    const content = contentOf(item);
    const paras = paragraphsOf(content);
    const head = paras.length > 0 ? textOf((paras[0]?.props as { children?: ReactNode }).children) : splitDash(itemText(item)).label;
    const body = paras.length > 1 ? paras.slice(1) : paras.length === 0 ? splitDash(itemText(item)).rest || undefined : undefined;
    return { head, body, state: stateOf(content) };
  });
  return (
    <Fig kind="steps" title={title}>
      <ol className="rf-steps" role="list">
        {steps.map((s, i) => (
          <li key={i} className="rf-step" data-state={s.state} style={at(i)}>
            <span className="rf-step__n" aria-hidden>
              {i + 1}
            </span>
            <span className="rf-step__head">{s.head}</span>
            {s.body ? <div className="rf-step__body">{s.body}</div> : null}
          </li>
        ))}
      </ol>
    </Fig>
  );
}

/* ---------- stats: the number large, what it counts beneath ---------- */

export function GraphStat({ title, children }: { title?: string; children?: ReactNode }) {
  const items = listItems(children).map((item) => {
    const { token, rest } = firstToken(itemText(item));
    const { label, rest: hint } = splitDash(rest);
    return { value: token, label, hint: hint || undefined, state: stateOf(contentOf(item)) };
  });
  return (
    <Fig kind="stats" title={title} wide={items.length > 2}>
      <ul className="rf-stats" role="list" data-n={items.length}>
        {items.map((s, i) => {
          const m = s.value.match(/^(\d[\d,]*)(\D*)$/);
          return (
            <li key={i} className="rf-stat" data-state={s.state} style={at(i)}>
              <span className="rf-stat__value" {...(m ? { "data-count": m[1].replace(/,/g, ""), "data-suffix": m[2] } : {})}>
                {s.value}
              </span>
              <span className="rf-stat__label">{s.label}</span>
              {s.hint ? <span className="rf-note">{s.hint}</span> : null}
            </li>
          );
        })}
      </ul>
    </Fig>
  );
}

/* ---------- a table: row lines only, numbers aligned ---------- */

const numeric = (v: unknown) => typeof v === "string" && /^[\s~≈<>+\-−]*[\d.,]+/.test(v);

export function GraphTable({ title, children }: { title?: string; children?: ReactNode }) {
  const t = tableOf(children);
  if (!t) return null;
  return (
    <Fig kind="table" title={title}>
      <div className="rf-table__scroll">
        <table className="rf-table">
          <thead>
            <tr>
              {t.headers.map((h, i) => (
                <th key={i} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.rows.map((row, r) => (
              <tr key={r} style={at(r)}>
                {row.map((cell, c) =>
                  c === 0 ? (
                    <th key={c} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={c} data-num={numeric(cell) ? "" : undefined}>
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Fig>
  );
}

/* ---------- a tree: each level drawn hanging from the one above ---------- */

type TreeNode = { label: string; meta?: string; accent?: boolean; children?: TreeNode[] };

function fromList(items: ReturnType<typeof listItems>): TreeNode[] {
  return items.map((item) => {
    const kids = fromList(nestedList(item));
    const [label, meta] = itemText(item).split(/\s+[—–]\s+/);
    return { label, meta, accent: hasHost(contentOf(item), ["strong", "b"]), children: kids.length ? kids : undefined };
  });
}

function Branches({ nodes, depth }: { nodes: TreeNode[]; depth: number }) {
  return (
    <ul className="rf-tree__list" role={depth === 0 ? "tree" : "group"}>
      {nodes.map((n, i) => (
        <li key={i} className="rf-tree__node" role="treeitem" aria-expanded={n.children ? true : undefined} data-state={n.accent ? "now" : "done"} style={at(depth)}>
          <span className="rf-tree__label">{n.label}</span>
          {n.meta ? <span className="rf-note">{n.meta}</span> : null}
          {n.children ? <Branches nodes={n.children} depth={depth + 1} /> : null}
        </li>
      ))}
    </ul>
  );
}

export function GraphTree({ title, nodes, children }: { title?: string; nodes?: TreeNode[]; children?: ReactNode }) {
  const list = nodes ?? fromList(listItems(children));
  return (
    <Fig kind="tree" title={title}>
      <Branches nodes={list} depth={0} />
    </Fig>
  );
}

/** What a Read page's MDX gets in place of mdxcn's figures. The rest of mdxcn's set stays as it was. */
export const READ_FIGURES = { GraphTimeline, Steps, GraphStat, GraphTable, GraphTree };
