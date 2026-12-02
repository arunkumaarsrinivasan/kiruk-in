"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Atlas, type AtlasChapter } from "@/components/work-showcase/atlas/Atlas";
import type { AtlasResolve } from "@/components/work-showcase/atlas/engine";
import type { AtlasData } from "@/components/work-showcase/atlas/layout";
import { canDecrypt, fetchManifest, forgetKey, importKey, openBlob, openMeta, recallKey, rememberKey, unlock } from "@/lib/vault/client";
import type { VaultAtlasIndex, VaultManifest } from "@/lib/vault/format";
import "./vault-atlas.css";

/**
 * A vault set's atlas: the same private pictures as the gallery, drawn as
 * clusters of tiles (work-showcase/atlas). It opens with the same access as
 * the gallery: an approved email link (the server hands the key to a visitor
 * holding its cookie), a key the gallery already holds for this tab, or the
 * password. Locked, it shows the title, the note and a password field.
 * Every tile sheet is decrypted in the browser as the atlas asks for it.
 */

type Phase = "checking" | "absent" | "no-atlas" | "unsupported" | "locked" | "opening" | "open";

export function VaultAtlas({ set, title, children }: { set: string; title: string; children?: ReactNode }) {
  const [phase, setPhase] = useState<Phase>("checking");
  const [manifest, setManifest] = useState<VaultManifest | null>(null);
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [index, setIndex] = useState<VaultAtlasIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const urls = useRef(new Map<string, Promise<string>>());
  const input = useRef<HTMLInputElement>(null);

  const release = useCallback(() => {
    for (const pending of urls.current.values()) pending.then((url) => URL.revokeObjectURL(url), () => {});
    urls.current.clear();
  }, []);

  useEffect(() => release, [release]);

  const open = useCallback(
    async (m: VaultManifest, k: CryptoKey) => {
      setPhase("opening");
      const meta = await openMeta(m, k);
      if (!meta.atlas) {
        setPhase("no-atlas");
        return;
      }
      const plain = await openBlob(m.set, meta.atlas, k);
      setIndex(JSON.parse(new TextDecoder().decode(plain)) as VaultAtlasIndex);
      setKey(k);
      setPhase("open");
    },
    [],
  );

  const tryRemembered = useCallback(
    async (m: VaultManifest) => {
      // approved by email: the access cookie fetches the key; a static host or a 401 falls through
      try {
        const r = await fetch(`/api/vault/key?set=${encodeURIComponent(m.set)}`, { cache: "no-store" });
        if (r.ok) {
          const a = (await r.json()) as { state?: string; key?: string };
          if (a.state === "open" && a.key) {
            await open(m, await importKey(Uint8Array.from(atob(a.key), (c) => c.charCodeAt(0))));
            return true;
          }
        }
      } catch {
        // no access route here, or not approved
      }
      const raw = recallKey(m.set);
      if (!raw) return false;
      try {
        await open(m, await importKey(raw));
        return true;
      } catch {
        forgetKey(m.set);
        setPhase("locked");
        return false;
      }
    },
    [open],
  );

  useEffect(() => {
    let live = true;
    (async () => {
      if (!canDecrypt()) return setPhase("unsupported");
      const m = await fetchManifest(set).catch(() => null);
      if (!live) return;
      if (!m) return setPhase("absent");
      setManifest(m);
      if (!(await tryRemembered(m)) && live) setPhase("locked");
    })();
    return () => {
      live = false;
    };
  }, [set, tryRemembered]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const password = input.current?.value ?? "";
    if (!manifest || !password) return;
    setError(null);
    setPhase("opening");
    try {
      const raw = await unlock(manifest, password);
      if (!raw) {
        setError("That password does not open this set.");
        setPhase("locked");
        input.current?.select();
        return;
      }
      rememberKey(manifest.set, raw);
      if (input.current) input.current.value = "";
      await open(manifest, await importKey(raw));
    } catch {
      setError("Something went wrong while opening it. Try again.");
      setPhase("locked");
    }
  };

  const lock = () => {
    if (manifest) forgetKey(manifest.set);
    release();
    setKey(null);
    setIndex(null);
    setPhase("locked");
  };

  const resolve = useMemo<AtlasResolve | undefined>(() => {
    if (!key || !index) return undefined;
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

  if (phase === "open" && data && index && resolve) {
    return (
      <div className="vat" data-open="">
        <div className="vat-bar">
          <p className="ws-eyebrow">{title}</p>
          <button type="button" className="vat-lock" onClick={lock}>
            Lock
          </button>
        </div>
        <Atlas data={data} chapters={index.chapters as AtlasChapter[]} label={index.label} summary={index.summary} resolve={resolve} />
      </div>
    );
  }

  return (
    <section className="vat" aria-label={title} onPointerEnter={() => phase === "locked" && manifest && tryRemembered(manifest)}>
      <div className="vat-card">
        <p className="ws-eyebrow">{title}</p>
        {children ? <div className="vat-note">{children}</div> : null}
        {phase === "absent" ? (
          <p className="vat-status">The locked atlas is not on this copy of the site.</p>
        ) : phase === "no-atlas" ? (
          <p className="vat-status">This set has no atlas yet.</p>
        ) : phase === "unsupported" ? (
          <p className="vat-status">This browser cannot decrypt the atlas. A current Chrome, Safari, Firefox or Edge can.</p>
        ) : phase === "checking" ? (
          <p className="vat-status">Checking…</p>
        ) : (
          <form className="vat-form" onSubmit={submit}>
            <label className="vat-label" htmlFor={`vat-${set}`}>
              Password
            </label>
            <div className="vat-row">
              <input
                ref={input}
                id={`vat-${set}`}
                className="vat-input"
                type="password"
                autoComplete="current-password"
                spellCheck={false}
                disabled={phase === "opening"}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `vat-${set}-error` : undefined}
              />
              <button type="submit" className="vat-open" disabled={phase === "opening"}>
                {phase === "opening" ? "Opening…" : "Open"}
              </button>
            </div>
            {error ? (
              <p id={`vat-${set}-error`} className="vat-error" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        )}
      </div>
    </section>
  );
}
