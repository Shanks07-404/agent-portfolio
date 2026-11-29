"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";
import { MODULES } from "./modules";

/**
 * Marks <html data-module> while a module page is open. The layout keys off
 * the URL, not the DOM: Next.js keeps visited pages mounted (hidden), so a
 * DOM check like :has([data-panel]) would stay true after going back.
 */
export function RouteState() {
  const path = usePathname();
  useLayoutEffect(() => {
    const open = MODULES.some((m) => path === m.href || path.startsWith(`${m.href}/`));
    if (open) document.documentElement.dataset.module = "1";
    else delete document.documentElement.dataset.module;
  }, [path]);
  return null;
}
