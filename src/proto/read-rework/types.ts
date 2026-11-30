import type { ReactNode } from "react";

/** One page of Read, flattened: its place in the whole directory and on its shelf. */
export interface ProtoPage {
  /** Its number across all of Read, 1… */
  n: number;
  shelf: "life" | "making" | "work" | "skills";
  shelfTitle: string;
  kind: string;
  title: string;
  href?: string;
  summary?: string;
  meta?: string;
  image?: string;
  minutes?: number;
  /** Set when the page can be opened inside the prototype. */
  sample?: string;
}

export interface Linked {
  label: string;
  pages: { title: string; href: string; summary?: string }[];
}

/** The page being read, with what each direction needs to frame it. */
export interface ProtoDoc {
  key: string;
  page: ProtoPage;
  lede: string;
  facts: string[];
  sections: { id: string; text: string }[];
  /** Typed links (the making-of lineage); empty for kinds that have none. */
  linked: Linked[];
  prev?: ProtoPage;
  next?: ProtoPage;
  body: ReactNode;
}

export interface VariantProps {
  doc: ProtoDoc;
  all: ProtoPage[];
  /** Where a page opens: inside the prototype when it is a sample, else its real address. */
  hrefOf: (p: { href?: string; sample?: string }) => string | undefined;
}
