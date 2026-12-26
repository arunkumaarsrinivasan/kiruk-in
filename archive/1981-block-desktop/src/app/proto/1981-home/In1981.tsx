"use client";

import { useEffect } from "react";
import { useDesignEra } from "@/contexts/DesignEraContext";

/** This page is only ever 1981: open it there, whatever era the visitor was last in. */
export function In1981() {
  const { setEra } = useDesignEra();
  useEffect(() => {
    setEra("1981");
    // once, on arrival; after that the nav's eras are the visitor's to change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
