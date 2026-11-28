"use client";

// Small parts of the Link Previews tool: the scaled frame, the segmented
// control, the status dot, the editable title, the crop target and the image
// picker. Spec: .claude/skills/link-previews/references/tool.md.

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import type { TitleSlot } from "@/lib/link-previews/templates";
import { FRAME, type Box, type Focus, type SingleImage } from "@/lib/link-previews/types";

export type Status = "missing" | "draft" | "saved" | "stale";

const STATUS_LABEL: Record<Status, string> = { missing: "Missing", draft: "Draft", saved: "Saved", stale: "Stale" };

export function Dot({ status }: { status: Status }) {
  if (status === "saved") return null;
  return (
    <span className={`lp-dot lp-dot--${status}`} role="img" aria-label={STATUS_LABEL[status]} title={STATUS_LABEL[status]} />
  );
}

export function Chevron() {
  return (
    <svg className="lp-chevron" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ── scaled frame ─────────────────────────────────────────────────────── */

/** A 1200×630 layer scaled to its box's width; children are drawn in frame pixels. */
export function ScaledFrame({
  children,
  className = "",
  onDragOver,
  onDragLeave,
  onDrop,
}: {
  children: ReactNode;
  className?: string;
  onDragOver?: (event: React.DragEvent) => void;
  onDragLeave?: (event: React.DragEvent) => void;
  onDrop?: (event: React.DragEvent) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / FRAME.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`lp-frame ${className}`} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      <div
        className="lp-frame__layer"
        style={
          {
            transform: `scale(${scale ?? 1})`,
            visibility: scale === null ? "hidden" : "visible",
            "--frame-scale": scale ?? 1,
          } as CSSProperties
        }
      >
        {children}
      </div>
    </div>
  );
}

/* ── segmented ────────────────────────────────────────────────────────── */

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; width: number } | null>(null);
  const [placed, setPlaced] = useState(false);

  const place = useCallback(() => {
    const option = ref.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (option) setThumb({ x: option.offsetLeft, width: option.offsetWidth });
  }, []);

  useLayoutEffect(place, [place, value, options.length]);

  useEffect(() => {
    // The slide starts only after the thumb has been placed once.
    const frame = requestAnimationFrame(() => setPlaced(true));
    const el = ref.current;
    const observer = new ResizeObserver(place);
    if (el) observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [place]);

  const onKeyDown = (event: ReactKeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const at = options.findIndex((option) => option.value === value);
    const next = options[(at + step + options.length) % options.length];
    onChange(next.value);
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  };

  return (
    <div ref={ref} className="lp-seg" role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      <span
        className={`lp-seg__thumb${placed ? " is-placed" : ""}`}
        style={thumb ? { transform: `translateX(${thumb.x}px)`, width: thumb.width } : undefined}
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={option.value === value ? 0 : -1}
          className="lp-seg__option"
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/* ── editable title ───────────────────────────────────────────────────── */

function readTitle(el: HTMLElement): string {
  let text = "";
  const nodes = Array.from(el.childNodes);
  nodes.forEach((node, i) => {
    if (node.nodeName === "BR") {
      // The last <br> only makes a trailing line break visible; it is never part of the value.
      if (i < nodes.length - 1) text += "\n";
    } else {
      text += node.textContent ?? "";
    }
  });
  return text.replace(/ /g, " ");
}

function writeTitle(el: HTMLElement, text: string) {
  el.textContent = text;
  if (text.endsWith("\n")) el.appendChild(document.createElement("br"));
}

function insertAtCaret(el: HTMLElement, text: string) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  if (!el.contains(range.commonAncestorContainer)) return;
  range.deleteContents();
  const node = document.createTextNode(text);
  range.insertNode(node);
  range.setStartAfter(node);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

/** The template's title slot, editable in place with the exact title style. */
export function EditableTitle({ slot, onChange }: { slot: TitleSlot; onChange: (title: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const held = useRef<string | null>(null);

  // The element holds its own text while typing; it is rewritten only when
  // the value changes from outside (undo, another page).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || held.current === slot.text) return;
    const focused = document.activeElement === el;
    writeTitle(el, slot.text);
    held.current = slot.text;
    if (focused) {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const last = el.lastChild;
      if (last?.nodeName === "BR") {
        range.setEndBefore(last);
        range.collapse(false);
      }
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }, [slot.text]);

  const commit = () => {
    const el = ref.current;
    if (!el) return;
    const value = readTitle(el);
    const last = el.lastChild;
    if (value.endsWith("\n") && last?.nodeName !== "BR") el.appendChild(document.createElement("br"));
    held.current = value;
    onChange(value);
  };

  return (
    <div
      ref={ref}
      data-og-title=""
      className="lp-title"
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-label="Title"
      aria-multiline="true"
      tabIndex={0}
      spellCheck={false}
      style={{ ...slot.style, position: "relative", zIndex: 2, cursor: "text", minHeight: slot.fit.size * 0.9 }}
      onInput={commit}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        if (ref.current) insertAtCaret(ref.current, "\n");
        commit();
      }}
      onPaste={(event) => {
        event.preventDefault();
        const text = event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
        if (ref.current && text) insertAtCaret(ref.current, text);
        commit();
      }}
      onDrop={(event) => event.preventDefault()}
    />
  );
}

/* ── crop target ──────────────────────────────────────────────────────── */

const naturalSizes = new Map<string, { width: number; height: number }>();

function useNaturalSize(url: string | null) {
  const [size, setSize] = useState(() => (url ? naturalSizes.get(url) ?? null : null));
  useEffect(() => {
    if (!url) return setSize(null);
    const known = naturalSizes.get(url);
    if (known) return setSize(known);
    let live = true;
    const image = new Image();
    image.onload = () => {
      const next = { width: image.naturalWidth, height: image.naturalHeight };
      naturalSizes.set(url, next);
      if (live) setSize(next);
    };
    image.src = url;
    return () => {
      live = false;
    };
  }, [url]);
  return size;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** A transparent target exactly over the image box: drag, or use the arrow keys, to move the image. */
export function CropTarget({
  box,
  image,
  url,
  onFocusChange,
}: {
  box: Box;
  image: SingleImage;
  url: string;
  /** `key` names the gesture, so one drag is one undo step. */
  onFocusChange: (focus: Focus, key: string, kind: "crop" | "nudge") => void;
}) {
  const natural = useNaturalSize(url);
  const drag = useRef<{ x: number; y: number; focus: Focus; key: string; scale: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const slack = () => {
    if (!natural) return { x: 0, y: 0 };
    const cover = Math.max(box.width / natural.width, box.height / natural.height) * (image.zoom ?? 1);
    return { x: natural.width * cover - box.width, y: natural.height * cover - box.height };
  };

  const move = (from: Focus, dx: number, dy: number): Focus => {
    const s = slack();
    return {
      x: s.x > 0.5 ? round3(clamp01(from.x - dx / s.x)) : from.x,
      y: s.y > 0.5 ? round3(clamp01(from.y - dy / s.y)) : from.y,
    };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const el = event.currentTarget;
    el.setPointerCapture(event.pointerId);
    el.focus();
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      focus: image.focus,
      key: `crop:${Date.now()}`,
      scale: el.getBoundingClientRect().width / box.width || 1,
    };
    setDragging(true);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    const next = move(start.focus, (event.clientX - start.x) / start.scale, (event.clientY - start.y) / start.scale);
    if (next.x !== image.focus.x || next.y !== image.focus.y) onFocusChange(next, start.key, "crop");
  };

  const end = () => {
    drag.current = null;
    setDragging(false);
  };

  const onKeyDown = (event: ReactKeyboardEvent) => {
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!arrow) return;
    event.preventDefault();
    const by = event.shiftKey ? 50 : 10;
    const next = move(image.focus, arrow[0] * by, arrow[1] * by);
    if (next.x !== image.focus.x || next.y !== image.focus.y) onFocusChange(next, "nudge", "nudge");
  };

  return (
    <div
      className="lp-crop"
      role="group"
      aria-label="Image crop. Drag or use the arrow keys to move the image."
      tabIndex={0}
      style={{ left: box.x, top: box.y, width: box.width, height: box.height, cursor: dragging ? "grabbing" : "grab" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={onKeyDown}
    />
  );
}

/* ── image picker ─────────────────────────────────────────────────────── */

export type PickerOption = { key: string; label: string; thumb: string; sheet?: boolean; src?: string };

export function ImagePicker({
  current,
  options,
  open,
  onOpenChange,
  onChoose,
  onUpload,
  uploading,
  note,
}: {
  current: PickerOption | null;
  options: PickerOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChoose: (option: PickerOption) => void;
  onUpload: (file: File) => void;
  uploading: boolean;
  note: string | null;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const list = wrap.current?.querySelector<HTMLElement>('[role="listbox"]');
    (list?.querySelector<HTMLElement>('[aria-selected="true"]') ?? list?.querySelector<HTMLElement>('[role="option"]'))?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) onOpenChange(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onOpenChange(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onOpenChange]);

  const name = current?.label ?? "Choose an image";

  return (
    <div ref={wrap} className="lp-picker">
      <button
        ref={button}
        type="button"
        className="lp-picker__button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Image source: ${name}`}
        onClick={() => onOpenChange(!open)}
      >
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element -- a dev-only thumbnail of a file next/image cannot reach
          <img className="lp-picker__thumb" src={current.thumb} alt="" width={24} height={24} />
        ) : (
          <span className="lp-picker__thumb" />
        )}
        <span className="lp-picker__name">{name}</span>
        <Chevron />
      </button>
      {open ? (
        <div className="lp-popover">
          <div className="lp-popover__grid" role="listbox" aria-label="Image source">
            {options.map((option) => (
              <button
                key={option.key}
                type="button"
                role="option"
                aria-selected={option.key === current?.key}
                className="lp-option"
                onClick={() => {
                  onChoose(option);
                  onOpenChange(false);
                  button.current?.focus();
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- a dev-only thumbnail of a file next/image cannot reach */}
                <img src={option.thumb} alt="" loading="lazy" />
                <span>{option.label}</span>
              </button>
            ))}
          </div>
          <div className="lp-popover__footer">
            <button type="button" className="lp-button lp-button--quiet" disabled={uploading} onClick={() => input.current?.click()}>
              {uploading ? "Uploading…" : "Upload"}
            </button>
            <span role="status">{note ?? "PNG, JPEG or WebP, up to 10 MB"}</span>
            <input
              ref={input}
              className="lp-hidden"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label="Image file"
              tabIndex={-1}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) onUpload(file);
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
