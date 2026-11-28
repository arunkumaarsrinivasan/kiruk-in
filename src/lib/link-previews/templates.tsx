"use client";

// Share image templates: the shared frame parts, every template, and the
// registry the Link Previews tool (/link-previews on the dev server) draws from.
//
// HOW TO ADD A TEMPLATE
// 1. Add its name and what it uses to TEMPLATE_USES in ./template-names.ts
//    (the save endpoint reads that file to validate names and to hash pages).
// 2. Write a Frame component below from the shared parts (FrameRoot,
//    TextColumn, Panel) and add one entry to TEMPLATES with a label, a
//    titleBox, an imageBox and the Frame. It then shows in the Template view.
// 3. Change no existing template: every saved image was drawn by one of them.
//
// RULES EVERY TEMPLATE KEEPS
// - The frame is 1200×630 and is captured by serialising its DOM, so it uses
//   inline styles only, with the element reset (RESET) on every element. No
//   classes, no CSS variables from the site.
// - Images are a plain <img>, never next/image: the capture needs the real
//   source URL. That is the one scoped lint exception in this file.
// - The title is drawn through TextColumn (the shared fitted title), so the
//   tool's editable title and the capture always match.
// - With `entry.image` null the template is type only, never a placeholder.
// - Sheets and both themes are handled. The text's bottom inset is
//   `system.textBottom`, which keeps the title clear of the pill X draws over
//   a card's bottom-left corner.
// - Only the site's display family is available inside the capture.
//
// Specs: .claude/skills/link-previews/references/tool.md § Templates.

import { useMemo, useSyncExternalStore, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { fitTitle, fontFamilyCss, fontsReady, subscribeFonts, type Fit } from "./fit";
import { layoutOf } from "./hash";
import { DEFAULT_TEMPLATE, TEMPLATE_USES, templateName, type TemplateName } from "./template-names";
import { FRAME, isSheet, type Box, type Entry, type EntryImage, type System } from "./types";

export type TitleSlot = { text: string; style: CSSProperties; fit: Fit };

export type FrameProps = {
  entry: Entry;
  system: System;
  /** Turns a source path from the manifest into a URL the dev server serves. */
  resolve: (src: string) => string;
  /** The tool swaps the plain title for its editable one; the capture never does. */
  renderTitle?: (slot: TitleSlot) => ReactNode;
};

export type TemplateDef = {
  label: string;
  uses: { theme: boolean; image: boolean; color: boolean };
  titleBox: (entry: Entry, system: System) => { width: number; height: number };
  imageBox: (entry: Entry, system: System) => Box | null;
  Frame: ComponentType<FrameProps>;
};

/* ── shared parts ─────────────────────────────────────────────────────── */

const RESET: CSSProperties = {
  boxSizing: "border-box",
  margin: 0,
  padding: 0,
  border: 0,
  minWidth: 0,
  letterSpacing: "normal",
  textTransform: "none",
  textAlign: "left",
  fontStyle: "normal",
};

const labelLine = (system: System) => Math.round(system.labelSize * system.labelLineHeight);

/** 415 with the default geometry, in every template. */
const titleHeight = (system: System) =>
  FRAME.height - system.margin - system.textBottom - labelLine(system) - system.labelGap;

function useFontsReady(): boolean {
  return useSyncExternalStore(subscribeFonts, fontsReady, () => false);
}

function FrameRoot({ background, system, children }: { background: string; system: System; children: ReactNode }) {
  return (
    <div
      data-og-frame=""
      style={{
        ...RESET,
        position: "relative",
        display: "flex",
        width: FRAME.width,
        height: FRAME.height,
        overflow: "hidden",
        background,
        fontFamily: fontFamilyCss(system.font.family),
        fontOpticalSizing: "auto",
      }}
    >
      {children}
    </div>
  );
}

function FittedTitle({
  text,
  box,
  system,
  ink,
  renderTitle,
}: {
  text: string;
  box: { width: number; height: number };
  system: System;
  ink: string;
  renderTitle?: FrameProps["renderTitle"];
}) {
  const ready = useFontsReady();
  // `ready` is a dependency so the fit is redone once the real font is in.
  const fit = useMemo(
    () => fitTitle(text, box, system),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- box is rebuilt every render; its numbers are the inputs
    [text, box.width, box.height, system, ready],
  );
  const style: CSSProperties = {
    ...RESET,
    display: "block",
    width: box.width,
    fontFamily: fontFamilyCss(system.font.family),
    fontOpticalSizing: "auto",
    fontWeight: system.font.titleWeight,
    fontSize: fit.size,
    lineHeight: system.lineHeight,
    color: ink,
    whiteSpace: "pre-wrap",
    overflowWrap: "normal",
    wordBreak: "normal",
    visibility: ready ? "visible" : "hidden",
  };
  if (renderTitle) return <>{renderTitle({ text, style, fit })}</>;
  return (
    <div data-og-title="" style={style}>
      {text}
    </div>
  );
}

function TextColumn({
  width,
  paddingRight,
  entry,
  system,
  ink,
  label,
  renderTitle,
}: {
  width: number;
  paddingRight: number;
  entry: Entry;
  system: System;
  ink: string;
  label: string;
  renderTitle?: FrameProps["renderTitle"];
}) {
  const box = { width: width - system.margin - paddingRight, height: titleHeight(system) };
  return (
    <div
      style={{
        ...RESET,
        position: "relative",
        display: "flex",
        flexDirection: "column",
        flex: "none",
        width,
        height: FRAME.height,
        padding: `${system.margin}px ${paddingRight}px ${system.textBottom}px ${system.margin}px`,
      }}
    >
      <div
        style={{
          ...RESET,
          flex: "none",
          fontWeight: system.font.labelWeight,
          fontSize: system.labelSize,
          lineHeight: system.labelLineHeight,
          color: label,
          whiteSpace: "nowrap",
        }}
      >
        {system.domain}
      </div>
      <div style={{ ...RESET, flexGrow: 1 }} />
      <FittedTitle text={entry.title} box={box} system={system} ink={ink} renderTitle={renderTitle} />
    </div>
  );
}

const IMG: CSSProperties = {
  ...RESET,
  display: "block",
  maxWidth: "none",
  maxHeight: "none",
  objectFit: "cover",
};

function Panel({
  box,
  image,
  system,
  resolve,
  style,
}: {
  box: Box;
  image: NonNullable<EntryImage>;
  system: System;
  resolve: FrameProps["resolve"];
  style?: CSSProperties;
}) {
  let content: ReactNode;
  if (isSheet(image)) {
    const n = image.sheet.length;
    const cols = Math.max(1, image.columns);
    const rows = Math.ceil(n / cols);
    const cw = Math.floor(box.width / cols);
    const ch = Math.floor(box.height / rows);
    content = image.sheet.map((src, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const width = col === cols - 1 ? box.width - cw * (cols - 1) : cw;
      const height = row === rows - 1 ? box.height - ch * (rows - 1) : ch;
      return (
        // eslint-disable-next-line @next/next/no-img-element -- the capture serialises this DOM and needs the real source URL
        <img
          key={`${i}-${src}`}
          src={resolve(src)}
          alt=""
          draggable={false}
          style={{ ...IMG, position: "absolute", left: col * cw, top: row * ch, width, height }}
        />
      );
    });
  } else {
    const at = `${image.focus.x * 100}% ${image.focus.y * 100}%`;
    const zoom = image.zoom ?? 1;
    content = (
      // eslint-disable-next-line @next/next/no-img-element -- the capture serialises this DOM and needs the real source URL
      <img
        src={resolve(image.src)}
        alt=""
        draggable={false}
        style={{
          ...IMG,
          width: box.width,
          height: box.height,
          objectPosition: at,
          transformOrigin: at,
          transform: zoom === 1 ? "none" : `scale(${zoom})`,
        }}
      />
    );
  }
  return (
    <div
      data-og-panel=""
      style={{
        ...RESET,
        position: "relative",
        flex: "none",
        width: box.width,
        height: box.height,
        overflow: "hidden",
        background: system.colors.panel,
        ...style,
      }}
    >
      {content}
    </div>
  );
}

/* ── Plate (default; Josh Puckett's design) ───────────────────────────── */

const plateTitleBox: TemplateDef["titleBox"] = (entry, system) => ({
  width: (entry.image ? FRAME.width - system.panelWidth - system.panelGap : FRAME.width - system.margin) - system.margin,
  height: titleHeight(system),
});

const plateImageBox: TemplateDef["imageBox"] = (entry, system) =>
  entry.image
    ? { x: FRAME.width - system.panelWidth, y: 0, width: system.panelWidth, height: FRAME.height }
    : null;

function Plate({ entry, system, resolve, renderTitle }: FrameProps) {
  const colors = system.colors[entry.theme] ?? system.colors.light;
  const box = plateImageBox(entry, system);
  return (
    <FrameRoot background={colors.background} system={system}>
      <TextColumn
        width={box ? FRAME.width - system.panelWidth : FRAME.width}
        paddingRight={box ? system.panelGap : system.margin}
        entry={entry}
        system={system}
        ink={colors.ink}
        label={colors.label}
        renderTitle={renderTitle}
      />
      {box && entry.image ? <Panel box={box} image={entry.image} system={system} resolve={resolve} /> : null}
    </FrameRoot>
  );
}

/* ── Poster ───────────────────────────────────────────────────────────── */

type Rgb = [number, number, number];

const HEX = /^#[0-9a-f]{6}$/i;

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;

const hex = (c: Rgb) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const validHex = (value: string | undefined, fallback: string) => (value && HEX.test(value) ? value : fallback);

/** Poster's background, ink and label, worked out from the site colour. */
export function posterColors(system: System): { background: string; ink: string; label: string } {
  const background = validHex(system.color, "#000000");
  const bg = rgb(background);
  const lightInk = rgb(validHex(system.colors.dark.ink, "#ffffff"));
  const darkInk = rgb(validHex(system.colors.light.ink, "#000000"));
  const useLight = contrast(lightInk, bg) >= contrast(darkInk, bg);
  const ink = useLight ? lightInk : darkInk;
  const a = useLight ? 0.72 : 0.6;
  const mixed = ink.map((v, i) => Math.round(v * a + bg[i] * (1 - a))) as Rgb;
  return { background, ink: hex(ink), label: hex(contrast(mixed, bg) >= 4.5 ? mixed : ink) };
}

const posterTitleBox: TemplateDef["titleBox"] = (_entry, system) => ({
  width: FRAME.width - 2 * system.margin,
  height: titleHeight(system),
});

function Poster({ entry, system, renderTitle }: FrameProps) {
  const colors = posterColors(system);
  return (
    <FrameRoot background={colors.background} system={system}>
      <TextColumn
        width={FRAME.width}
        paddingRight={system.margin}
        entry={entry}
        system={system}
        ink={colors.ink}
        label={colors.label}
        renderTitle={renderTitle}
      />
    </FrameRoot>
  );
}

/* ── Inset ────────────────────────────────────────────────────────────── */

const insetImageBox: TemplateDef["imageBox"] = (entry, system) => {
  if (!entry.image) return null;
  const height = FRAME.height - 2 * system.margin;
  const width = Math.round((height * system.panelWidth) / FRAME.height);
  return { x: FRAME.width - system.margin - width, y: system.margin, width, height };
};

const insetTitleBox: TemplateDef["titleBox"] = (entry, system) => {
  const box = insetImageBox(entry, system);
  return {
    width: box ? box.x - system.margin - system.panelGap : FRAME.width - 2 * system.margin,
    height: titleHeight(system),
  };
};

function Inset({ entry, system, resolve, renderTitle }: FrameProps) {
  const colors = system.colors[entry.theme] ?? system.colors.light;
  const box = insetImageBox(entry, system);
  return (
    <FrameRoot background={colors.background} system={system}>
      <TextColumn
        width={box ? box.x : FRAME.width}
        paddingRight={box ? system.panelGap : system.margin}
        entry={entry}
        system={system}
        ink={colors.ink}
        label={colors.label}
        renderTitle={renderTitle}
      />
      {box && entry.image ? (
        <Panel
          box={box}
          image={entry.image}
          system={system}
          resolve={resolve}
          style={{ position: "absolute", left: box.x, top: box.y, borderRadius: 24 }}
        />
      ) : null}
    </FrameRoot>
  );
}

/* ── registry ─────────────────────────────────────────────────────────── */

export const TEMPLATES: Record<TemplateName, TemplateDef> = {
  plate: { label: "Plate", uses: TEMPLATE_USES.plate, titleBox: plateTitleBox, imageBox: plateImageBox, Frame: Plate },
  poster: { label: "Poster", uses: TEMPLATE_USES.poster, titleBox: posterTitleBox, imageBox: () => null, Frame: Poster },
  inset: { label: "Inset", uses: TEMPLATE_USES.inset, titleBox: insetTitleBox, imageBox: insetImageBox, Frame: Inset },
};

export { DEFAULT_TEMPLATE };

/* ── layouts ──────────────────────────────────────────────────────────── */

const WHOLE_FRAME: Box = { x: 0, y: 0, width: FRAME.width, height: FRAME.height };

/** The entry as its template sees it: a Type only page reaches it with no image. */
function drawn(entry: Entry, template: TemplateName): Entry {
  const typeOnly = layoutOf(entry) === "type-only" || !TEMPLATES[template].uses.image;
  return typeOnly ? { ...entry, image: null } : entry;
}

/** The box the title is fitted into, or null in Image only, which has no title. */
export function titleBoxFor(entry: Entry, system: System, template: string) {
  if (layoutOf(entry) === "image-only") return null;
  const name = templateName(template);
  return TEMPLATES[name].titleBox(drawn(entry, name), system);
}

/** Where the image sits, or null when the frame shows none. */
export function imageBoxFor(entry: Entry, system: System, template: string): Box | null {
  if (layoutOf(entry) === "image-only") return WHOLE_FRAME;
  const name = templateName(template);
  return TEMPLATES[name].imageBox(drawn(entry, name), system);
}

/** Image only skips the template: the image alone across the whole frame. */
function ImageOnly({ entry, system, resolve }: FrameProps) {
  return (
    <FrameRoot background={system.colors.panel} system={system}>
      {entry.image ? <Panel box={WHOLE_FRAME} image={entry.image} system={system} resolve={resolve} /> : null}
    </FrameRoot>
  );
}

/** The one frame every preview, grid card, gallery card and capture renders. */
export function PreviewFrame({ template, ...props }: FrameProps & { template: string }) {
  if (layoutOf(props.entry) === "image-only") return <ImageOnly {...props} />;
  const name = templateName(template);
  const { Frame } = TEMPLATES[name];
  return <Frame {...props} entry={drawn(props.entry, name)} />;
}
