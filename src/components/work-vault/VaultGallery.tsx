"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  canDecrypt,
  fetchManifest,
  forgetKey,
  importKey,
  openBlob,
  openMeta,
  recallKey,
  rememberKey,
  unlock,
} from "@/lib/vault/client";
import { DEFAULT_GROUPS, type VaultImage, type VaultItem, type VaultManifest, type VaultMeta } from "@/lib/vault/format";
import "./vault.css";

/**
 * A private gallery: a password form until it is unlocked, then the pictures.
 * The page around it belongs to the era; the pictures keep their own look on
 * a neutral ground.
 */

const DEFAULT_KINDS = DEFAULT_GROUPS.map((g) => g.label.toLowerCase()).join(", ");

type Opened = { manifest: VaultManifest; key: CryptoKey; meta: VaultMeta };

export function VaultGallery({
  set,
  title,
  kinds = DEFAULT_KINDS,
  count: knownCount,
  children,
}: {
  set: string;
  title: string;
  kinds?: string;
  /** From the server, when this build carries the set. */
  count: number | null;
  children?: ReactNode;
}) {
  const id = useId();
  const [count, setCount] = useState(knownCount);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const manifest = useRef<Promise<VaultManifest | null> | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  /** Where focus goes after the next render: into the gallery, or back to the field. */
  const focusNext = useRef<"gallery" | "field" | null>(null);

  // The manifest, and the key this tab already holds, if any.
  useEffect(() => {
    let live = true;
    const loading = fetchManifest(set);
    manifest.current = loading;
    loading
      .then(async (m) => {
        if (!live) return;
        if (!m) {
          setMissing(true);
          return;
        }
        setCount(m.count);
        const raw = canDecrypt() ? recallKey(set) : null;
        if (!raw) return;
        try {
          const key = await importKey(raw);
          const meta = await openMeta(m, key);
          if (live) setOpened({ manifest: m, key, meta });
        } catch {
          // the set was sealed again under a new key since this tab unlocked it
          forgetKey(set);
        }
      })
      .catch(() => {
        // offline or a server error: the form stays, and submitting tries again
        manifest.current = null;
      });
    return () => {
      live = false;
    };
  }, [set]);

  useEffect(() => {
    if (focusNext.current === "gallery" && opened) heading.current?.focus();
    if (focusNext.current === "field" && !opened) {
      input.current?.focus();
      input.current?.select();
    }
    focusNext.current = null;
  }, [opened, error]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    if (!password) {
      focusNext.current = "field";
      setError("Type the password you were given.");
      return;
    }
    if (!canDecrypt()) {
      setError("This browser cannot decrypt the gallery here. Open the page over HTTPS in a current browser.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      manifest.current ??= fetchManifest(set);
      const m = await manifest.current;
      if (!m) {
        setMissing(true);
        return;
      }
      const raw = await unlock(m, password);
      if (!raw) {
        focusNext.current = "field";
        setError("That password does not open this gallery.");
        return;
      }
      const key = await importKey(raw);
      const meta = await openMeta(m, key);
      rememberKey(set, raw);
      focusNext.current = "gallery";
      setOpened({ manifest: m, key, meta });
    } catch {
      manifest.current = null;
      focusNext.current = "field";
      setError("It could not be opened just now. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function lock() {
    forgetKey(set);
    focusNext.current = "field";
    setOpened(null);
  }

  const inside = `${count ? `${count} images` : "Images"} inside: ${kinds}.`;

  return (
    <section className="wv" aria-labelledby={`${id}-title`} data-open={opened ? "" : undefined}>
      <div className="wv__head">
        <div className="wv__intro">
          <p className="ws-eyebrow">{opened ? "Private gallery · unlocked" : "Private gallery · locked"}</p>
          <h4 id={`${id}-title`} ref={heading} tabIndex={-1} className="wv__title">
            {title}
          </h4>
          {opened ? (
            <p className="wv__why">
              {opened.meta.items.length} images, shown to you in confidence. Please do not copy them or pass them on. They stay open in this tab
              until you lock it or close the tab.
            </p>
          ) : (
            <>
              {children ? <div className="wv__why">{children}</div> : null}
              <p className="wv__inside">{inside}</p>
            </>
          )}
        </div>

        {opened ? (
          <button type="button" className="wv__lock" onClick={lock}>
            Lock
          </button>
        ) : missing ? (
          <p className="wv__missing">The gallery is not on this copy of the site yet.</p>
        ) : (
          <form className="wv__form" onSubmit={onSubmit} noValidate>
            <label className="wv__label" htmlFor={`${id}-password`}>
              Password
            </label>
            <div className="wv__row">
              <input
                ref={input}
                id={`${id}-password`}
                className="wv__input"
                name="password"
                type="password"
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                onInput={() => {
                  if (error) setError(null);
                }}
              />
              <button type="submit" className="wv__submit" disabled={busy}>
                {busy ? "Unlocking…" : "Unlock"}
              </button>
            </div>
            <p id={`${id}-error`} className="wv__error" role="alert">
              {error}
            </p>
          </form>
        )}
      </div>

      {opened ? <OpenGallery key={opened.manifest.meta} set={set} cryptoKey={opened.key} meta={opened.meta} /> : null}
    </section>
  );
}

/* ── unlocked ───────────────────────────────────────────── */

type Load = (name: string) => Promise<string>;

/** Decrypted pictures as object URLs, made on demand and revoked when the gallery goes away. */
function usePictures(set: string, key: CryptoKey): Load {
  const urls = useRef(new Map<string, Promise<string>>());
  useEffect(() => {
    const made = urls.current;
    return () => {
      for (const url of made.values()) url.then((u) => URL.revokeObjectURL(u), () => {});
      made.clear();
    };
  }, [set, key]);
  return useCallback(
    (name: string) => {
      let url = urls.current.get(name);
      if (!url) {
        url = openBlob(set, name, key).then((plain) => URL.createObjectURL(new Blob([plain], { type: "image/webp" })));
        urls.current.set(name, url);
        url.catch(() => urls.current.delete(name));
      }
      return url;
    },
    [set, key],
  );
}

type Slide = { item: VaultItem; itemIndex: number; viewIndex: number };

function OpenGallery({ set, cryptoKey, meta }: { set: string; cryptoKey: CryptoKey; meta: VaultMeta }) {
  const load = usePictures(set, cryptoKey);
  const [at, setAt] = useState<number | null>(null);

  // groups in their order, then every view of every item as one run to step through
  const groups = useMemo(
    () => meta.groups.map((g) => ({ ...g, items: meta.items.filter((item) => item.group === g.id) })).filter((g) => g.items.length),
    [meta],
  );
  const slides = useMemo(() => {
    const out: Slide[] = [];
    let itemIndex = 0;
    for (const g of groups) {
      for (const item of g.items) {
        item.views.forEach((_, viewIndex) => out.push({ item, itemIndex, viewIndex }));
        itemIndex++;
      }
    }
    return out;
  }, [groups]);

  return (
    <div className="wv__groups">
      {groups.map((g) => (
        <section key={g.id} className="wv-group" aria-label={g.label}>
          <h5 className="wv-group__title">
            {g.label} <span className="wv-group__count">{g.items.length}</span>
          </h5>
          <ul className="wv-grid">
            {g.items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="wv-tile"
                  onClick={() => setAt(slides.findIndex((s) => s.item === item))}
                  aria-haspopup="dialog"
                >
                  <Thumb image={item.thumb} load={load} />
                  <span className="wv-tile__title">{item.title}</span>
                  {item.caption ? <span className="wv-tile__note">{item.caption}</span> : null}
                  {item.views.length > 1 ? <span className="wv-tile__more">{item.views.length - 1} closer views</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {at !== null ? <Viewer slides={slides} total={meta.items.length} at={at} onAt={setAt} load={load} /> : null}
    </div>
  );
}

/** A tile's picture: decrypted when the tile nears the viewport. */
function Thumb({ image, load }: { image: VaultImage; load: Load }) {
  const box = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let live = true;
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen.disconnect();
        load(image.f).then(
          (u) => live && setUrl(u),
          () => live && setFailed(true),
        );
      },
      { rootMargin: "400px" },
    );
    seen.observe(el);
    return () => {
      live = false;
      seen.disconnect();
    };
  }, [image.f, load]);

  return (
    <span ref={box} className="wv-tile__pic">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- an object URL of a picture decrypted in this tab
        <img src={url} alt="" width={image.w} height={image.h} decoding="async" draggable={false} />
      ) : failed ? (
        <span className="wv-tile__failed">Could not load</span>
      ) : null}
    </span>
  );
}

/* ── the large view ─────────────────────────────────────── */

function Viewer({
  slides,
  total,
  at,
  onAt,
  load,
}: {
  slides: Slide[];
  total: number;
  at: number;
  onAt: (at: number | null) => void;
  load: Load;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<{ name: string; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [actual, setActual] = useState(false);

  const slide = slides[at];
  const view = slide.item.views[slide.viewIndex];
  const firstOfItem = at - slide.viewIndex;
  const url = shown?.name === view.f ? shown.url : null;

  // Opened as a modal: the browser traps focus inside, closes on Escape and
  // hands focus back to the tile that opened it.
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (!el.open) el.showModal();
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
    };
  }, []);

  useEffect(() => {
    let live = true;
    setFailed(false);
    setActual(false);
    stage.current?.scrollTo(0, 0);
    load(view.f).then(
      (u) => live && setShown({ name: view.f, url: u }),
      () => live && setFailed(true),
    );
    // have the next one ready
    const next = slides[at + 1];
    if (next) load(next.item.views[next.viewIndex].f).catch(() => {});
    return () => {
      live = false;
    };
  }, [at, view.f, slides, load]);

  const go = (to: number) => {
    if (to >= 0 && to < slides.length) onAt(to);
  };

  // A long strip reads at its full width with a scroll, not shrunk to the window's height.
  const tall = view.h / view.w > 2.2;

  return (
    <dialog
      ref={dialog}
      className="wv-view"
      aria-labelledby={`${id}-title`}
      onClose={() => onAt(null)}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onKeyDown={(event) => {
        // on the picture itself the arrows pan it
        if (event.target === stage.current) return;
        if (event.key === "ArrowRight") go(at + 1);
        else if (event.key === "ArrowLeft") go(at - 1);
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div className="wv-view__frame">
        <header className="wv-view__bar">
          <div className="wv-view__what">
            <h2 id={`${id}-title`} className="wv-view__title">
              {slide.item.title}
            </h2>
            <p className="wv-view__count">
              {slide.itemIndex + 1} of {total}
              {slide.item.views.length > 1 ? ` · ${view.label}` : ""}
            </p>
          </div>
          <button type="button" className="wv-view__btn" aria-pressed={actual} onClick={() => setActual((v) => !v)}>
            {actual ? "Fit to window" : "Actual size"}
          </button>
          <button type="button" className="wv-view__btn" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </header>

        <div ref={stage} className="wv-view__stage" data-size={actual ? "actual" : tall ? "width" : "fit"} tabIndex={0} aria-label="Picture. Scroll to pan.">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- an object URL of a picture decrypted in this tab
            <img
              src={url}
              alt={slide.viewIndex ? `${slide.item.alt} Closer view: ${view.label}.` : slide.item.alt}
              width={view.w}
              height={view.h}
              draggable={false}
              onClick={() => setActual((v) => !v)}
            />
          ) : (
            <p className="wv-view__status" role="status">
              {failed ? "This picture could not be loaded." : "Decrypting…"}
            </p>
          )}
        </div>

        <footer className="wv-view__foot">
          {slide.item.caption ? <p className="wv-view__note">{slide.item.caption}</p> : null}
          {slide.item.views.length > 1 ? (
            <ul className="wv-view__views" aria-label="Views of this picture">
              {slide.item.views.map((v, i) => (
                <li key={v.f}>
                  <button type="button" className="wv-view__chip" aria-current={i === slide.viewIndex ? "true" : undefined} onClick={() => go(firstOfItem + i)}>
                    {v.label}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="wv-view__nav">
            <button type="button" className="wv-view__btn" onClick={() => go(at - 1)} disabled={at === 0}>
              <span aria-hidden>←</span> Previous
            </button>
            <button type="button" className="wv-view__btn" onClick={() => go(at + 1)} disabled={at === slides.length - 1}>
              Next <span aria-hidden>→</span>
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
