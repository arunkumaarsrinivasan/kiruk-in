export type ShelfId = "life" | "making" | "work" | "skills";

export interface ProtoShelf {
  id: ShelfId;
  title: string;
  kind: string;
  blurb: string;
  note: string;
  href?: string;
  hrefLabel?: string;
  count: number;
}

export interface ProtoPage {
  shelf: ShelfId;
  /** The group it sits in on its shelf: "Patterns", "Dead ends", "Web", or the shelf's own kind. */
  kind: string;
  title: string;
  href?: string;
  summary?: string;
  meta?: string;
  image?: string;
  stat?: { value: string; label: string };
  /** Reading time, where the page is a file with words in it. */
  minutes?: number;
  /** The page's own section headings, in order. */
  sections?: string[];
  /** Addresses of the pages this one is linked to. */
  links?: string[];
}

export interface VariantProps {
  shelves: ProtoShelf[];
  pages: ProtoPage[];
}
