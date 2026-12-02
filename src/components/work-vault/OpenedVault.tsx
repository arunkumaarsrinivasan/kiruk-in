"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Atlas, type AtlasChapter } from "@/components/work-showcase/atlas/Atlas";
import type { AtlasResolve } from "@/components/work-showcase/atlas/engine";
import type { AtlasData } from "@/components/work-showcase/atlas/layout";
import { openBlob } from "@/lib/vault/client";
import type { VaultAtlasIndex, VaultMeta } from "@/lib/vault/format";
import { OpenGallery } from "./OpenGallery";

/**
 * An opened set: the atlas to explore (clusters, links, a tile large on a
 * click), and the same pictures as a list grouped by kind. A set without an
 * atlas shows only the list.
 */

type View = "canvas" | "list";

/** Decrypts the atlas's files as the atlas asks for them; object URLs are let go on unmount. */
export function useAtlas(set: string, key: CryptoKey | null, meta: VaultMeta | null) {
  const [index, setIndex] = useState<VaultAtlasIndex | null>(null);
  const urls = useRef(new Map<string, Promise<string>>());

  useEffect(() => {
    setIndex(null);
    if (!key || !meta?.atlas) return;
    let live = true;
    openBlob(set, meta.atlas, key)
      .then((plain) => live && setIndex(JSON.parse(new TextDecoder().decode(plain)) as VaultAtlasIndex))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [set, key, meta]);

  useEffect(() => {
    const made = urls.current;
    return () => {
      for (const pending of made.values()) pending.then((url) => URL.revokeObjectURL(url), () => {});
      made.clear();
    };
  }, [set, key]);

  const resolve = useMemo<AtlasResolve | null>(() => {
    if (!key || !index) return null;
    return (path) => {
      const cached = urls.current.get(path);
      if (cached) return cached;
      const name = index.files[path];
      if (!name) return Promise.reject(new Error(`no ${path} in the atlas`));
      const pending = openBlob(set, name, key).then((buf) => URL.createObjectURL(new Blob([buf], { type: path.endsWith(".png") ? "image/png" : "image/webp" })));
      urls.current.set(path, pending);
      return pending;
    };
  }, [key, index, set]);

  const data = useMemo<AtlasData | null>(() => (index ? { ...index.data, base: "" } : null), [index]);
  return { index, data, resolve };
}

export function OpenedVault({ set, cryptoKey, meta }: { set: string; cryptoKey: CryptoKey; meta: VaultMeta }) {
  const { index, data, resolve } = useAtlas(set, cryptoKey, meta);
  const [view, setView] = useState<View>(meta.atlas ? "canvas" : "list");
  const canvas = view === "canvas" && meta.atlas;

  return (
    <div className="vx-open">
      {meta.atlas ? (
        <div className="vx-views" role="group" aria-label="How to look at it">
          <button type="button" className="vx-view" aria-pressed={view === "canvas"} onClick={() => setView("canvas")}>
            Canvas
          </button>
          <button type="button" className="vx-view" aria-pressed={view === "list"} onClick={() => setView("list")}>
            List
          </button>
        </div>
      ) : null}
      {canvas ? (
        data && index && resolve ? (
          <Atlas data={data} chapters={index.chapters as AtlasChapter[]} label={index.label} summary={index.summary} resolve={resolve} />
        ) : (
          <p className="wv__note">Opening the canvas…</p>
        )
      ) : (
        <OpenGallery key={meta.set} set={set} cryptoKey={cryptoKey} meta={meta} />
      )}
    </div>
  );
}
