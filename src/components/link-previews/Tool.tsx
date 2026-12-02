"use client";

// The Link Previews tool: a dev-only page (/link-previews) where each public
// page's share image is adjusted and saved. Drafts and undo live in memory;
// only a save writes, through the dev-only endpoints beside the page.
// Spec: .claude/skills/link-previews/references/tool.md.

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent } from "react";
import { clearContentWait, clearTubeBoot } from "@/components/ui/loader/tube/boot";
import { makePng, OVERFLOW } from "@/lib/link-previews/capture";
import { fitTitle, fontsReady, loadFonts, subscribeFonts } from "@/lib/link-previews/fit";
import { canonical, definitionHash, layoutOf } from "@/lib/link-previews/hash";
import { TEMPLATE_NAMES, templateName, type TemplateName } from "@/lib/link-previews/template-names";
import { imageBoxFor, PreviewFrame, TEMPLATES, titleBoxFor } from "@/lib/link-previews/templates";
import {
  isSheet,
  isSingle,
  PATH_RULE,
  type Entry,
  type EntryImage,
  type EntryVideo,
  type Focus,
  type Layout,
  type Manifest,
  type SheetImage,
  type Source,
  type System,
  type Theme,
} from "@/lib/link-previews/types";
import {
  Chevron,
  CropTarget,
  Dot,
  EditableTitle,
  ImagePicker,
  ScaledFrame,
  Segmented,
  type PickerOption,
  type Status,
} from "./parts";
import "./tool.css";

export type FileSizes = Record<string, { image: number | null; video: number | null }>;

type Props = { manifest: Manifest; files: FileSizes; sources: Source[]; registryPath: string | null };

type Doc = { entries: Entry[]; template: TemplateName; color: string };
type View = { kind: "all" } | { kind: "template" } | { kind: "page"; id: string };
type Kind = "title" | "crop" | "nudge" | "color" | "theme" | "layout" | "source" | "template";
type Step = {
  key: string;
  kind: Kind;
  time: number;
  breaks: number;
  before: Doc;
  after: Doc;
  viewBefore: View;
  viewAfter: View;
};
type State = { doc: Doc; undo: Step[]; redo: Step[]; view: View };
type Page = { entry: Entry; inDoc: boolean; status: Status };

const MERGES = new Set<Kind>(["title", "crop", "nudge", "color"]);
const MIB = 1024 * 1024;
const POST_HEADERS = { "x-link-previews": "1" };

/** A source in public/ loads from its public path; one in og/sources through the source route. */
function resolve(src: string): string {
  if (src.startsWith("public/")) return src.slice("public".length);
  return `/link-previews/source?file=${encodeURIComponent(src.slice(src.lastIndexOf("/") + 1))}`;
}

const withLayout = (entry: Entry): Entry => ({ ...entry, layout: entry.layout ?? (entry.image ? "type-and-image" : "type-only") });

const titleCase = (text: string) =>
  text
    .split("-")
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");

function groupOf(path: string): string {
  const parts = path.split("/").filter(Boolean);
  return parts.length > 1 ? titleCase(parts[0]) : "Pages";
}

/** The draft a sitemap page with no entry starts from. */
function defaultDraft(path: string, taken: Set<string>): Entry {
  const base = path === "/" ? "home" : path.slice(1).replace(/\//g, "-");
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  taken.add(id);
  const last = path.split("/").filter(Boolean).pop();
  return {
    id,
    path,
    title: last ? titleCase(last) : "Home",
    group: groupOf(path),
    theme: "light",
    image: null,
    layout: "type-only",
    version: null,
    savedHash: null,
  };
}

async function sitemapPaths(): Promise<string[]> {
  const read = async (url: string): Promise<Document | null> => {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) return null;
      const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
      return xml.querySelector("parsererror") ? null : xml;
    } catch {
      return null;
    }
  };
  const locs = (xml: Document) => Array.from(xml.getElementsByTagName("loc")).map((loc) => loc.textContent?.trim() ?? "");
  const pathOf = (loc: string): string | null => {
    try {
      const path = decodeURI(new URL(loc, location.origin).pathname).replace(/(.)\/$/, "$1");
      return path;
    } catch {
      return null;
    }
  };

  const root = await read("/sitemap.xml");
  if (!root) return [];
  let pages = [root];
  if (root.documentElement.localName === "sitemapindex") {
    const children = await Promise.all(
      locs(root).map((loc) => {
        const path = pathOf(loc);
        return path ? read(path) : null;
      }),
    );
    pages = children.filter((child): child is Document => !!child);
  }
  const paths = pages.flatMap(locs).map(pathOf);
  return Array.from(new Set(paths.filter((path): path is string => !!path && PATH_RULE.test(path))));
}

function megabytes(bytes: number): string {
  const mb = bytes / 1_000_000;
  return `${mb.toFixed(mb < 0.1 ? 2 : 1)} MB`;
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error ?? new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

const MP4_BRANDS = ["isom", "iso2", "iso3", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "mmp4", "MSNV", "dash"];

async function looksLikeMp4(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const text = (from: number) => String.fromCharCode(...head.slice(from, from + 4));
  return head.length >= 12 && text(4) === "ftyp" && MP4_BRANDS.includes(text(8));
}

function videoSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((done, fail) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "metadata";
    const finish = (result: { width: number; height: number } | Error) => {
      URL.revokeObjectURL(url);
      if (result instanceof Error) fail(result);
      else done(result);
    };
    video.onloadedmetadata = () =>
      video.videoWidth && video.videoHeight
        ? finish({ width: video.videoWidth, height: video.videoHeight })
        : finish(new Error("This video has no picture."));
    video.onerror = () => finish(new Error("This browser can’t read that video."));
    video.src = url;
  });
}

const isVideoFile = (file: File) => file.type.startsWith("video/") || /\.(mp4|m4v|mov|webm)$/i.test(file.name);
const isImageFile = (file: File) => ["image/png", "image/jpeg", "image/webp"].includes(file.type);

function isTextField(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement) return true;
  if (!(target instanceof HTMLInputElement)) return false;
  return ["text", "search", "url", "tel", "email", "password", "number"].includes(target.type);
}

export function Tool(props: Props) {
  // The frames are fitted with the real font in the browser, so nothing is drawn on the server.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    clearContentWait();
    clearTubeBoot();
    setMounted(true);
  }, []);
  return mounted ? <Workbench {...props} /> : <div className="lp" />;
}

function Workbench({ manifest, files: filesAtLoad, sources: sourcesAtLoad, registryPath }: Props) {
  const base = manifest.system;
  const skip = useMemo(() => manifest.skip ?? [], [manifest.skip]);

  const [state, setState] = useState<State>(() => ({
    doc: {
      entries: manifest.entries.map(withLayout),
      // The template and colour as loaded stay the session's starting point.
      template: templateName(base.template),
      color: (base.color ?? "#000000").toLowerCase(),
    },
    undo: [],
    redo: [],
    view: { kind: "all" },
  }));
  const [saved, setSaved] = useState<Record<string, Entry>>(() =>
    Object.fromEntries(manifest.entries.map((entry) => [entry.id, withLayout(entry)])),
  );
  const [files, setFiles] = useState(filesAtLoad);
  const [sources, setSources] = useState(sourcesAtLoad);
  const [sitemap, setSitemap] = useState<string[]>([]);
  const [saving, setSaving] = useState<{ id?: string; i?: number; n?: number } | null>(null);
  const [failures, setFailures] = useState<Record<string, string>>({});
  const [batchNote, setBatchNote] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingLayout, setPendingLayout] = useState<{ id: string; layout: Layout } | null>(null);
  const [dropping, setDropping] = useState(false);
  const [copied, setCopied] = useState(false);

  const originalSheets = useRef<Record<string, SheetImage>>(
    Object.fromEntries(
      manifest.entries.filter((entry) => isSheet(entry.image)).map((entry) => [entry.id, entry.image as SheetImage]),
    ),
  );
  const manifestHasColor = useRef(base.color !== undefined);
  const videoInput = useRef<HTMLInputElement>(null);

  const ready = useSyncExternalStore(subscribeFonts, fontsReady, () => false);
  const { doc } = state;
  const system = useMemo<System>(() => ({ ...base, template: doc.template, color: doc.color }), [base, doc.template, doc.color]);
  const uses = TEMPLATES[doc.template].uses;

  useEffect(() => {
    void loadFonts(base);
    void sitemapPaths().then(setSitemap);
  }, [base]);

  /* ── pages ──────────────────────────────────────────────────────────── */

  const missing = useMemo(() => {
    const paths = new Set(doc.entries.map((entry) => entry.path));
    const taken = new Set(doc.entries.map((entry) => entry.id));
    const skipped = (path: string) =>
      skip.some((rule) => path === rule.path || (rule.path !== "/" && path.startsWith(`${rule.path}/`)));
    return sitemap.filter((path) => !paths.has(path) && !skipped(path)).map((path) => defaultDraft(path, taken));
  }, [sitemap, doc.entries, skip]);

  const statusOf = useCallback(
    (entry: Entry, inDoc: boolean): Status => {
      if (!inDoc) return "missing";
      const copy = saved[entry.id];
      if (!copy || files[entry.id]?.image == null || canonical(entry) !== canonical(copy)) return "draft";
      if (!copy.savedHash) return layoutOf(entry) === "image-only" ? "saved" : "stale";
      return copy.savedHash === definitionHash(entry, system, doc.template) ? "saved" : "stale";
    },
    [saved, files, system, doc.template],
  );

  const { groups, flat, byId } = useMemo(() => {
    const order: string[] = [];
    const inGroup = new Map<string, Page[]>();
    const add = (entry: Entry, inDoc: boolean) => {
      if (!inGroup.has(entry.group)) {
        inGroup.set(entry.group, []);
        order.push(entry.group);
      }
      inGroup.get(entry.group)?.push({ entry, inDoc, status: statusOf(entry, inDoc) });
    };
    doc.entries.forEach((entry) => add(entry, true));
    missing.forEach((entry) => add(entry, false));
    const groups = order.map((label) => ({ label, pages: inGroup.get(label) ?? [] }));
    const flat = groups.flatMap((group) => group.pages);
    return { groups, flat, byId: new Map(flat.map((page) => [page.entry.id, page])) };
  }, [doc.entries, missing, statusOf]);

  const latest = useRef({ state, byId, missing, system });
  latest.current = { state, byId, missing, system };

  // A selected view that stopped existing shows All.
  const view: View = state.view.kind === "page" && !byId.has(state.view.id) ? { kind: "all" } : state.view;
  const page = view.kind === "page" ? byId.get(view.id) ?? null : null;
  const needsSaving = flat.filter((item) => item.status !== "saved");

  const select = (next: View) => {
    setPickerOpen(false);
    setPendingLayout(null);
    setState((current) => ({ ...current, view: next }));
  };

  /* ── drafts and undo ────────────────────────────────────────────────── */

  const change = useCallback((kind: Kind, key: string, mutate: (doc: Doc) => Doc) => {
    setState((current) => {
      const after = mutate(current.doc);
      if (after === current.doc || canonical(after) === canonical(current.doc)) return current;
      const now = Date.now();
      const id = key.slice(key.indexOf(":") + 1);
      const breaks = kind === "title" ? (after.entries.find((entry) => entry.id === id)?.title.split("\n").length ?? 1) - 1 : 0;
      const last = current.undo[current.undo.length - 1];
      const merges =
        !!last &&
        last.key === key &&
        last.kind === kind &&
        MERGES.has(kind) &&
        now - last.time <= 1000 &&
        (kind !== "title" || last.breaks === breaks);
      const step: Step = merges
        ? { ...last, after, time: now, viewAfter: current.view }
        : { key, kind, time: now, breaks, before: current.doc, after, viewBefore: current.view, viewAfter: current.view };
      return { ...current, doc: after, undo: merges ? [...current.undo.slice(0, -1), step] : [...current.undo, step], redo: [] };
    });
  }, []);

  /** Edits one page; a sitemap page with no entry joins the drafts on its first edit. */
  const edit = useCallback(
    (kind: Kind, id: string, update: (entry: Entry) => Entry, key = `${kind}:${id}`) => {
      change(kind, key, (current) => {
        if (current.entries.some((entry) => entry.id === id)) {
          return { ...current, entries: current.entries.map((entry) => (entry.id === id ? update(entry) : entry)) };
        }
        const draft = latest.current.missing.find((entry) => entry.id === id);
        return draft ? { ...current, entries: [...current.entries, update(draft)] } : current;
      });
    },
    [change],
  );

  /** Writes a value the server now holds (a save's stamp, a video) through the drafts and every undo step. */
  const writeThrough = useCallback((id: string, patch: (entry: Entry, live: boolean) => Entry, add?: Entry) => {
    setState((current) => {
      const apply = (target: Doc, live: boolean): Doc => {
        if (!target.entries.some((entry) => entry.id === id)) {
          return live && add ? { ...target, entries: [...target.entries, add] } : target;
        }
        return { ...target, entries: target.entries.map((entry) => (entry.id === id ? patch(entry, live) : entry)) };
      };
      const through = (step: Step): Step => ({ ...step, before: apply(step.before, false), after: apply(step.after, false) });
      return { ...current, doc: apply(current.doc, true), undo: current.undo.map(through), redo: current.redo.map(through) };
    });
  }, []);

  const undo = useCallback(() => {
    setState((current) => {
      const step = current.undo[current.undo.length - 1];
      if (!step) return current;
      return { doc: step.before, undo: current.undo.slice(0, -1), redo: [...current.redo, step], view: step.viewBefore };
    });
  }, []);

  const redo = useCallback(() => {
    setState((current) => {
      const step = current.redo[current.redo.length - 1];
      if (!step) return current;
      return { doc: step.after, undo: [...current.undo, step], redo: current.redo.slice(0, -1), view: step.viewAfter };
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || !(event.metaKey || event.ctrlKey) || isTextField(event.target)) return;
      const key = event.key.toLowerCase();
      const isRedo = (key === "z" && event.shiftKey) || (key === "y" && event.ctrlKey && !event.metaKey);
      if (!isRedo && key !== "z") return;
      event.preventDefault();
      event.stopPropagation();
      if (isRedo) redo();
      else undo();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [undo, redo]);

  /* ── saving ─────────────────────────────────────────────────────────── */

  const saveOne = useCallback(
    async (id: string): Promise<string | null> => {
      const now = latest.current;
      const entry = now.byId.get(id)?.entry;
      if (!entry) return "This page is no longer in the list.";
      const { template, color } = now.state.doc;
      try {
        const png = await makePng(entry, now.system, template, resolve);
        const sendColor = TEMPLATES[template].uses.color || manifestHasColor.current;
        const response = await fetch("/link-previews/save", {
          method: "POST",
          headers: { ...POST_HEADERS, "Content-Type": "application/json" },
          body: JSON.stringify({ entry, png, template, ...(sendColor ? { color } : {}) }),
        });
        const data = (await response.json().catch(() => null)) as { entry?: Entry; bytes?: number; error?: string } | null;
        if (!response.ok || !data?.entry) {
          throw new Error(data?.error ?? "The image could not be saved. Your draft is still here; try again.");
        }
        const server = data.entry;
        if (sendColor) manifestHasColor.current = true;
        // Edits made during the save stay a draft: they adopt only the stamp.
        writeThrough(
          id,
          (current, live) =>
            live && canonical(current) === canonical(entry)
              ? server
              : { ...current, version: server.version, savedHash: server.savedHash },
          server,
        );
        setSaved((copies) => ({ ...copies, [id]: server }));
        setFiles((sizes) => ({ ...sizes, [id]: { image: data.bytes ?? 0, video: sizes[id]?.video ?? null } }));
        setFailures(({ [id]: _cleared, ...rest }) => rest);
        return null;
      } catch (error) {
        const reason = error instanceof Error ? error.message : "The image could not be saved. Your draft is still here; try again.";
        setFailures((all) => ({ ...all, [id]: reason }));
        return reason;
      }
    },
    [writeThrough],
  );

  const save = async (id: string) => {
    if (saving) return;
    setSaving({ id });
    await saveOne(id);
    setSaving(null);
  };

  const saveAll = async () => {
    if (saving) return;
    const queue = needsSaving.map((item) => item.entry.id);
    const failed: string[] = [];
    setBatchNote(null);
    for (let i = 0; i < queue.length; i++) {
      setSaving({ i: i + 1, n: queue.length });
      const reason = await saveOne(queue[i]);
      if (reason) failed.push(reason);
    }
    setSaving(null);
    if (failed.length) setBatchNote(`${failed.length} of ${queue.length} couldn’t be saved: ${failed[0]}`);
  };

  /* ── images ─────────────────────────────────────────────────────────── */

  const setNote = (id: string, note: string | null) =>
    setNotes(({ [id]: _old, ...rest }) => (note ? { ...rest, [id]: note } : rest));

  const chooseImage = (id: string, image: NonNullable<EntryImage>) => {
    const waiting = pendingLayout?.id === id ? pendingLayout.layout : null;
    setPendingLayout(null);
    edit("source", id, (entry) => {
      if (canonical(entry.image) === canonical(image) && !waiting && layoutOf(entry) !== "type-only") return entry;
      const current = layoutOf(entry);
      const layout: Layout = waiting ?? (current === "type-only" ? (uses.image ? "type-and-image" : "image-only") : current);
      return { ...entry, image, layout };
    });
  };

  const chooseSource = (id: string, src: string) => {
    const current = latest.current.byId.get(id)?.entry;
    if (current && isSingle(current.image) && current.image.src === src && layoutOf(current) !== "type-only" && !pendingLayout) return;
    chooseImage(id, { src, focus: { x: 0.5, y: 0.5 } });
  };

  const chooseLayout = (id: string, layout: Layout) => {
    const entry = latest.current.byId.get(id)?.entry;
    if (!entry) return;
    if (layout === "type-only") {
      setPendingLayout(null);
      setPickerOpen(false);
      edit("layout", id, (current) => ({ ...current, layout }));
      return;
    }
    const first = sources[0];
    const image: EntryImage =
      entry.image ?? originalSheets.current[id] ?? (first ? { src: first.src, focus: { x: 0.5, y: 0.5 } } : null);
    if (!image) {
      // Nothing to show yet: the picker opens, and choosing an image switches to this layout.
      setPendingLayout({ id, layout });
      setPickerOpen(true);
      return;
    }
    setPendingLayout(null);
    edit("layout", id, (current) => ({ ...current, image: current.image ?? image, layout }));
  };

  const upload = async (id: string, file: File) => {
    if (!isImageFile(file)) return setNote(id, "Upload a PNG, JPEG or WebP image.");
    if (file.size > 10 * MIB) return setNote(id, "Images can be up to 10 MB.");
    setBusy((all) => ({ ...all, [`upload:${id}`]: true }));
    setNote(id, "Uploading…");
    try {
      const response = await fetch("/link-previews/upload", {
        method: "POST",
        headers: { ...POST_HEADERS, "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, data: await readAsDataUrl(file) }),
      });
      const data = (await response.json().catch(() => null)) as { source?: Source; error?: string } | null;
      if (!response.ok || !data?.source) throw new Error(data?.error ?? "The image could not be uploaded. Try again.");
      const source = data.source;
      setSources((all) => [...all.filter((other) => other.src !== source.src), source].sort((a, b) => a.label.localeCompare(b.label)));
      setNote(id, null);
      setPickerOpen(false);
      chooseSource(id, source.src);
    } catch (error) {
      setNote(id, error instanceof Error ? error.message : "The image could not be uploaded. Try again.");
    } finally {
      setBusy(({ [`upload:${id}`]: _done, ...rest }) => rest);
    }
  };

  /* ── video ──────────────────────────────────────────────────────────── */

  const setVideo = (id: string, video: EntryVideo | undefined, bytes: number | null) => {
    const patch = (entry: Entry): Entry => {
      const { video: _old, ...rest } = entry;
      return video ? { ...rest, video } : rest;
    };
    writeThrough(id, patch);
    setSaved((copies) => (copies[id] ? { ...copies, [id]: patch(copies[id]) } : copies));
    setFiles((sizes) => ({ ...sizes, [id]: { image: sizes[id]?.image ?? null, video: bytes } }));
  };

  const addVideo = async (id: string, file: File) => {
    if (!saved[id]) return setNote(id, "Save this page’s image before adding a video.");
    if (!(await looksLikeMp4(file))) return setNote(id, "That isn’t an MP4 video. Export it as MP4 (H.264) and try again.");
    if (file.size > 8 * MIB) return setNote(id, `Videos can be up to 8.4 MB. This one is ${megabytes(file.size)}.`);
    setBusy((all) => ({ ...all, [`video:${id}`]: true }));
    try {
      const size = await videoSize(file);
      setNote(id, "Uploading the video…");
      const response = await fetch(`/link-previews/video?id=${id}&width=${size.width}&height=${size.height}`, {
        method: "POST",
        headers: { ...POST_HEADERS, "Content-Type": "video/mp4" },
        body: file,
      });
      const data = (await response.json().catch(() => null)) as { video?: EntryVideo; bytes?: number; error?: string } | null;
      if (!response.ok || !data?.video) throw new Error(data?.error ?? "The video could not be saved. Try again.");
      setVideo(id, data.video, data.bytes ?? file.size);
      setNote(id, null);
    } catch (error) {
      setNote(id, error instanceof Error ? error.message : "The video could not be saved. Try again.");
    } finally {
      setBusy(({ [`video:${id}`]: _done, ...rest }) => rest);
    }
  };

  const removeVideo = async (id: string) => {
    setBusy((all) => ({ ...all, [`video:${id}`]: true }));
    try {
      const response = await fetch("/link-previews/video", {
        method: "POST",
        headers: { ...POST_HEADERS, "Content-Type": "application/json" },
        body: JSON.stringify({ id, remove: true }),
      });
      const data = (await response.json().catch(() => null)) as { kept?: string; error?: string } | null;
      if (!response.ok || !data) throw new Error(data?.error ?? "The video could not be removed. Try again.");
      setVideo(id, undefined, null);
      setNote(id, data.kept ? `Video removed. The file is still at ${data.kept}.` : null);
    } catch (error) {
      setNote(id, error instanceof Error ? error.message : "The video could not be removed. Try again.");
    } finally {
      setBusy(({ [`video:${id}`]: _done, ...rest }) => rest);
    }
  };

  /* ── header ─────────────────────────────────────────────────────────── */

  const heading = view.kind === "all" ? "All" : view.kind === "template" ? "Template" : page?.entry.path ?? "All";
  let action: { label: string; disabled: boolean; run: () => void } | null = null;
  let headerNote: string | null = null;
  if (page) {
    const id = page.entry.id;
    headerNote = failures[id] ?? null;
    if (saving?.id === id) action = { label: "Saving…", disabled: true, run: () => undefined };
    else if (page.status !== "saved") action = { label: "Save", disabled: !!saving, run: () => void save(id) };
  } else {
    headerNote = batchNote;
    if (saving?.n) action = { label: `Saving ${saving.i} of ${saving.n}…`, disabled: true, run: () => undefined };
    else if (needsSaving.length) action = { label: "Save all", disabled: !!saving, run: () => void saveAll() };
  }

  /* ── views ──────────────────────────────────────────────────────────── */

  const frame = (entry: Entry, template: string = doc.template) => (
    <PreviewFrame entry={entry} system={system} template={template} resolve={resolve} />
  );

  const renderAll = () => (
    <div className="lp-grid">
      {flat.map(({ entry, status }) => (
        <figure key={entry.id} className="lp-card">
          <ScaledFrame>{frame(entry)}</ScaledFrame>
          <figcaption className="lp-caption">
            <span className="lp-caption__label">{entry.path}</span>
            {entry.video ? <span>Video</span> : null}
            <Dot status={status} />
          </figcaption>
          <button type="button" className="lp-card__button" onClick={() => select({ kind: "page", id: entry.id })}>
            <span className="lp-hidden">Edit {entry.path}</span>
          </button>
        </figure>
      ))}
    </div>
  );

  const renderPage = ({ entry }: Page) => {
    const id = entry.id;
    const layout = layoutOf(entry);
    const shown: Layout = layout === "type-and-image" && !uses.image ? "type-only" : layout;
    const waiting = pendingLayout?.id === id;
    const titleBox = titleBoxFor(entry, system, doc.template);
    const imageBox = imageBoxFor(entry, system, doc.template);
    const overflow = !!titleBox && ready && fitTitle(entry.title, titleBox, system).overflow;
    const single = isSingle(entry.image) ? entry.image : null;
    const canShowImage = uses.image || shown === "image-only";
    const hasEntry = !!saved[id];
    const videoBusy = !!busy[`video:${id}`];
    const note = notes[id] ?? null;

    const sheet = originalSheets.current[id];
    const inSources = new Set(sources.map((source) => source.src));
    const others = Array.from(
      new Set(
        doc.entries.flatMap((other) => (isSingle(other.image) ? [other.image.src] : isSheet(other.image) ? other.image.sheet : [])),
      ),
    ).filter((src) => !inSources.has(src));
    const options: PickerOption[] = [
      ...(sheet ? [{ key: "sheet", label: `Sheet of ${sheet.sheet.length}`, thumb: resolve(sheet.sheet[0]), sheet: true }] : []),
      ...sources.map((source) => ({ key: source.src, label: source.label, thumb: resolve(source.src), src: source.src })),
      ...others.map((src) => ({ key: src, label: src.slice(src.lastIndexOf("/") + 1), thumb: resolve(src), src })),
    ];
    const currentKey = isSheet(entry.image) ? "sheet" : single?.src;
    const current = shown === "type-only" ? null : options.find((option) => option.key === currentKey) ?? null;

    const layouts: { value: Layout; label: string }[] = [
      { value: "type-only", label: "Text" },
      ...(uses.image ? [{ value: "type-and-image" as const, label: "Text & Image" }] : []),
      { value: "image-only", label: "Image" },
    ];

    const onDrop = (event: DragEvent) => {
      event.preventDefault();
      setDropping(false);
      const dropped = Array.from(event.dataTransfer.files);
      const video = dropped.find(isVideoFile);
      if (video) return void addVideo(id, video);
      const image = dropped.find(isImageFile);
      if (image && canShowImage) return void upload(id, image);
      setNote(
        id,
        !canShowImage
          ? "Drop an MP4 video."
          : hasEntry
            ? "Drop a PNG, JPEG or WebP image, or an MP4 video."
            : "Drop a PNG, JPEG or WebP image. A video can be added once this page’s image is saved.",
      );
    };

    return (
      <div className="lp-workspace">
        <ScaledFrame
          className={dropping ? "is-dropping" : ""}
          onDragOver={(event) => {
            if (!Array.from(event.dataTransfer.types).includes("Files")) return;
            event.preventDefault();
            setDropping(true);
          }}
          onDragLeave={() => setDropping(false)}
          onDrop={onDrop}
        >
          <PreviewFrame
            entry={entry}
            system={system}
            template={doc.template}
            resolve={resolve}
            renderTitle={(slot) => (
              <EditableTitle slot={slot} onChange={(title) => edit("title", id, (current) => ({ ...current, title }))} />
            )}
          />
          {single && imageBox ? (
            <CropTarget
              key={`${single.src}:${imageBox.width}x${imageBox.height}`}
              box={imageBox}
              image={single}
              url={resolve(single.src)}
              onFocusChange={(focus: Focus, key, kind) =>
                edit(
                  kind,
                  id,
                  (current) => (isSingle(current.image) ? { ...current, image: { ...current.image, focus } } : current),
                  `${key}:${id}`,
                )
              }
            />
          ) : null}
        </ScaledFrame>

        <div className="lp-controls">
          {uses.theme && shown !== "image-only" ? (
            <Segmented<Theme>
              label="Theme"
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              value={entry.theme}
              onChange={(theme) => edit("theme", id, (current) => ({ ...current, theme }))}
            />
          ) : null}
          <Segmented<Layout> label="Layout" options={layouts} value={pendingLayout && waiting ? pendingLayout.layout : shown} onChange={(next) => chooseLayout(id, next)} />
          {shown !== "type-only" || waiting ? (
            <ImagePicker
              current={current}
              options={options}
              open={pickerOpen}
              onOpenChange={(open) => {
                setPickerOpen(open);
                if (!open) setPendingLayout(null);
              }}
              onChoose={(option) => {
                if (option.sheet && sheet) chooseImage(id, sheet);
                else if (option.src) chooseSource(id, option.src);
              }}
              onUpload={(file) => void upload(id, file)}
              uploading={!!busy[`upload:${id}`]}
              note={note && pickerOpen ? note : null}
            />
          ) : null}
          {hasEntry ? (
            <>
              <button type="button" className="lp-button lp-button--quiet" disabled={videoBusy} onClick={() => videoInput.current?.click()}>
                {entry.video ? "Replace video" : "Add video"}
              </button>
              {entry.video ? (
                <button type="button" className="lp-button lp-button--quiet" disabled={videoBusy} onClick={() => void removeVideo(id)}>
                  Remove video
                </button>
              ) : null}
              <input
                ref={videoInput}
                className="lp-hidden"
                type="file"
                accept="video/mp4"
                aria-label="Video file"
                tabIndex={-1}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void addVideo(id, file);
                }}
              />
            </>
          ) : null}
        </div>

        {entry.video ? <VideoPreview video={entry.video} sizes={files[id]} /> : null}

        {overflow || note ? (
          <div className="lp-status">
            {overflow ? (
              <span className="lp-status__alert" role="alert">
                <span className="lp-dot lp-dot--stale" />
                {OVERFLOW}
              </span>
            ) : null}
            {note ? <span role="status">{note}</span> : null}
          </div>
        ) : null}
      </div>
    );
  };

  const renderTemplates = () => {
    const sample: Entry = flat.find(({ entry }) => layoutOf(entry) === "type-and-image" && isSingle(entry.image))?.entry ??
      flat[0]?.entry ?? {
        id: "sample",
        path: "/",
        title: "Your page title",
        group: "Pages",
        theme: "light",
        image: null,
        version: null,
        savedHash: null,
      };
    const where = registryPath ?? "the file that defines the share image templates";
    const promptHead = "I want a new share image template for this site.\n\nWhat I want: ";
    const promptSlot = "[Describe it: where the title and image go, the colors, the type, anything else.]";
    const promptTail = `\n\nRead the comment at the top of ${where} first. It explains how templates work and the rules to keep. Add mine there as a new template, and don't change the existing ones. It will appear in the Template gallery of the Link Previews tool.`;
    const copy = async () => {
      const text = promptHead + promptSlot + promptTail;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const area = document.createElement("textarea");
        area.value = text;
        area.className = "lp-hidden";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    };

    return (
      <div className="lp-gallery">
        {TEMPLATE_NAMES.map((name) => {
          const template = TEMPLATES[name];
          const isCurrent = name === doc.template;
          return (
            <figure key={name} className={`lp-card${isCurrent ? " is-current" : ""}`}>
              <ScaledFrame>{frame(sample, name)}</ScaledFrame>
              <figcaption className="lp-caption lp-caption--tall">
                <span className="lp-caption__label">{template.label}</span>
                <span className="lp-caption__end">
                  {template.uses.color ? (
                    <label className="lp-pill">
                      <span className="lp-pill__dot" style={{ background: doc.color }} />
                      {doc.color.toUpperCase()}
                      <Chevron />
                      <input
                        type="color"
                        value={doc.color}
                        aria-label={`${template.label} background color`}
                        onChange={(event) => {
                          const color = event.target.value.toLowerCase();
                          change("color", "color", (current) => ({ ...current, color }));
                        }}
                      />
                    </label>
                  ) : null}
                  {isCurrent ? <span className="lp-caption__current">Current</span> : null}
                </span>
              </figcaption>
              <button
                type="button"
                className="lp-card__button"
                aria-pressed={isCurrent}
                onClick={() => change("template", "template", (current) => ({ ...current, template: name }))}
              >
                <span className="lp-hidden">
                  {isCurrent ? `${template.label}, the current template` : `Use ${template.label} for every page`}
                </span>
              </button>
            </figure>
          );
        })}
        <figure className="lp-card">
          <div className="lp-prompt">
            <p className="lp-prompt__text">
              {promptHead}
              <mark>{promptSlot}</mark>
              {promptTail}
            </p>
            <div>
              <button type="button" className="lp-button lp-button--quiet" onClick={() => void copy()}>
                {copied ? "Copied" : "Copy prompt"}
              </button>
            </div>
          </div>
          <figcaption className="lp-caption lp-caption--tall">
            <span className="lp-caption__label">Make your own</span>
          </figcaption>
        </figure>
      </div>
    );
  };

  const row = (label: string, target: View, active: boolean, status?: Status) => (
    <button type="button" className="lp-row" aria-current={active ? "page" : undefined} onClick={() => select(target)}>
      <span className="lp-row__label">{label}</span>
      {status ? <Dot status={status} /> : null}
    </button>
  );

  return (
    <div className="lp">
      <aside className="lp-sidebar">
        <nav aria-label="Link previews">
          {row("All", { kind: "all" }, view.kind === "all")}
          {row("Template", { kind: "template" }, view.kind === "template")}
          {groups.map((group) => (
            <div key={group.label}>
              {groups.length > 1 ? <h2 className="lp-group">{group.label}</h2> : null}
              {group.pages.map(({ entry, status }) => (
                <div key={entry.id}>
                  {row(entry.path, { kind: "page", id: entry.id }, view.kind === "page" && view.id === entry.id, status)}
                </div>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="lp-canvas">
        <header className="lp-header">
          <h1>{heading}</h1>
          <div className="lp-header__end">
            {headerNote ? (
              <span className="lp-header__note" role="status">
                {headerNote}
              </span>
            ) : null}
            {action ? (
              <button type="button" className="lp-button" disabled={action.disabled} onClick={action.run}>
                {action.label}
              </button>
            ) : null}
          </div>
        </header>
        <div className="lp-content">
          {view.kind === "all" ? renderAll() : view.kind === "template" ? renderTemplates() : page ? renderPage(page) : null}
        </div>
      </div>
    </div>
  );
}

function VideoPreview({ video, sizes }: { video: EntryVideo; sizes?: { image: number | null; video: number | null } }) {
  const bytes = sizes?.video ?? null;
  const total = (sizes?.image ?? 0) + (bytes ?? 0);
  const url = `${resolve(video.src)}${video.version ? `?v=${video.version}` : ""}`;
  return (
    <div className="lp-video">
      <video src={url} muted loop autoPlay playsInline aria-label="Video preview" />
      <div className="lp-video__facts">
        <span className="lp-video__size">
          {bytes === null ? `File missing: ${video.src}, ` : `${megabytes(bytes)}, `}
          {video.width}×{video.height}
        </span>
        <span>Plays in Messages. Other apps show the image.</span>
        {total > 10_000_000 ? (
          <span className="lp-status__alert" role="alert">
            <span className="lp-dot lp-dot--stale" />
            The saved image and this video come to {megabytes(total)}, over the 10 MB Messages loads for one link.
          </span>
        ) : null}
      </div>
    </div>
  );
}
