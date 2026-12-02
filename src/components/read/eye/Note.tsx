/**
 * Rim notes (docs/READ_MDX_RESEARCH.md §4, components 1 and 2; skill read-lesson).
 * The column is where the eye fixates; the rims are its peripheral vision, so a
 * note sits beside the line it belongs to, not in it.
 *
 * - `<Note>`: a numbered sidenote. A small accent mark in the text; the note on
 *   the right, at that line's height. Phones: a tap on the mark unfolds it.
 * - `<Gloss>`: an unnumbered summary of a few words beside its paragraph, on the
 *   left, so a skimmer can read the rims alone. Phones: a small label above it.
 *
 * Both are written inline, inside the paragraph they belong to, and carry
 * `data-rr-skip`: the lesson and narrate.py leave their words out, so block
 * counts and word timings are the same with or without them. The number is a
 * CSS counter (no ids, works with JS off). Placement on the rims is done by
 * `useRimNotes` (rimNotes.tsx); without it the CSS hangs them beside the column.
 */

import type { ReactNode } from "react";
import "./notes.css";

export function Note({ children }: { children: ReactNode }) {
  return (
    <span className="rn" data-rr-skip="">
      <button type="button" className="rn-ref" aria-label="Note">
        <span className="rn-m" aria-hidden="true" />
      </button>
      <span className="rn-body" role="note">
        <span className="rn-m" aria-hidden="true" />
        {children}
      </span>
    </span>
  );
}

export function Gloss({ children }: { children: ReactNode }) {
  return (
    <span className="rg" data-rr-skip="" role="note">
      {children}
    </span>
  );
}
