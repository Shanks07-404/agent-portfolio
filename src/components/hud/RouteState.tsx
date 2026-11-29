"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import { MODULES } from "./modules";

/** Pages that take the whole screen (modules plus the fit check). */
const FULL_PAGES = [...MODULES.map((m) => m.href), "/fit"];

/** The visible element with this id: Next.js keeps visited pages mounted (hidden), so ids can repeat. */
function visibleTarget(hash: string) {
  if (!hash || hash.length < 2) return null;
  const id = decodeURIComponent(hash.slice(1));
  return [...document.querySelectorAll<HTMLElement>(`[id="${CSS.escape(id)}"]`)].find((el) => el.getClientRects().length > 0) ?? null;
}

function scrollToHash() {
  const el = visibleTarget(location.hash);
  if (!el) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  // A brief highlight so the eye finds what the link pointed at.
  el.classList.add("target-flash");
  window.setTimeout(() => el.classList.remove("target-flash"), 1600);
}

/**
 * Marks <html data-module> while a module page is open. The layout keys off
 * the URL, not the DOM: Next.js keeps visited pages mounted (hidden), so a
 * DOM check like :has([data-panel]) would stay true after going back.
 * Also scrolls to #anchors after client navigation, which Next.js doesn't do here.
 */
export function RouteState() {
  const path = usePathname();
  useLayoutEffect(() => {
    const open = FULL_PAGES.some((href) => path === href || path.startsWith(`${href}/`));
    if (open) document.documentElement.dataset.module = "1";
    else delete document.documentElement.dataset.module;
  }, [path]);

  // After a page change, land on the #anchor once the new page is painted.
  useEffect(() => {
    if (!location.hash) return;
    const id = window.setTimeout(scrollToHash, 60);
    return () => window.clearTimeout(id);
  }, [path]);

  // Same-page anchor links (e.g. /projects#x while on /projects) and back/forward.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented && !(e.target as HTMLElement).closest("a")) return;
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href*='#']");
      if (!a || a.origin !== location.origin || a.pathname !== location.pathname) return;
      window.setTimeout(scrollToHash, 30);
    };
    const onHash = () => scrollToHash();
    document.addEventListener("click", onClick);
    window.addEventListener("hashchange", onHash);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);
  return null;
}
