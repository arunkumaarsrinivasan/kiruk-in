// Shapes of the share-image manifest (og-images.json at the project root).
// Field rules: .claude/skills/link-previews/SKILL.md § Entries.

export type Theme = "light" | "dark";
export type Layout = "type-only" | "type-and-image" | "image-only";
export type Focus = { x: number; y: number };
export type SingleImage = { src: string; focus: Focus; zoom?: number };
export type SheetImage = { sheet: string[]; columns: number };
export type EntryImage = SingleImage | SheetImage | null;

export type EntryVideo = {
  src: string;
  type: "video/mp4";
  width: number;
  height: number;
  version?: string;
};

export type Entry = {
  id: string;
  path: string;
  title: string;
  group: string;
  theme: Theme;
  image: EntryImage;
  alt?: string;
  layout?: Layout;
  version: string | null;
  savedHash: string | null;
  video?: EntryVideo;
};

export type ThemeColors = { background: string; ink: string; label: string };

export type System = {
  template: string;
  color?: string;
  domain: string;
  font: { family: string; titleWeight: number; labelWeight: number };
  colors: { light: ThemeColors; dark: ThemeColors; panel: string };
  margin: number;
  textBottom: number;
  panelGap: number;
  panelWidth: number;
  labelSize: number;
  labelLineHeight: number;
  labelGap: number;
  lineHeight: number;
  titleSize: { min: number; max: number };
  maxLines: number;
};

/** A sitemap path the tool leaves alone, with why. Not part of the skill's manifest. */
export type Skip = { path: string; reason: string };

export type Manifest = { system: System; skip?: Skip[]; entries: Entry[] };

export type Source = { src: string; label: string; folder: string };

export type Box = { x: number; y: number; width: number; height: number };

export const FRAME = { width: 1200, height: 630 } as const;

export const isSheet = (image: EntryImage): image is SheetImage => !!image && "sheet" in image;
export const isSingle = (image: EntryImage): image is SingleImage => !!image && "src" in image;

export const ID_RULE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const PATH_RULE = /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/;
