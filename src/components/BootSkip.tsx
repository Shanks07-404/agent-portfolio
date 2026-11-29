"use client";

import { useEffect } from "react";

/** Wires the "Skip intro" button; the animation itself is pure CSS. */
export function BootSkip() {
  useEffect(() => {
    const root = document.documentElement;
    const btn = document.querySelector<HTMLButtonElement>("[data-boot-skip]");
    const skip = () => root.removeAttribute("data-boot");
    btn?.addEventListener("click", skip);
    const t = window.setTimeout(skip, 3200); // let the cursor stop blinking
    return () => {
      btn?.removeEventListener("click", skip);
      window.clearTimeout(t);
    };
  }, []);
  return null;
}
