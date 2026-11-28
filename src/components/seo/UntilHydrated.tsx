"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const subscribe = () => () => {};

/**
 * Keeps its children in the server HTML and through hydration, then drops
 * them. Readers that don't run JavaScript get the words as the page; once
 * JavaScript runs, the era's own home draws the same things and these go.
 * A client-side visit (no hydration) never renders them.
 */
export function UntilHydrated({ children }: { children: ReactNode }) {
  const fromServer = useSyncExternalStore(
    subscribe,
    () => false,
    () => true,
  );
  return fromServer ? children : null;
}
