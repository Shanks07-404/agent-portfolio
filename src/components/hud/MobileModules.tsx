"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MODULES } from "./modules";

/** On phones the ring is too small for labels: modules become a strip under the core. */
export function MobileModules() {
  const path = usePathname();
  return (
    <nav aria-label="Modules" className="mobile-modules -mx-4 mt-3 w-[calc(100%+2rem)] overflow-x-auto px-4 [scrollbar-width:none] sm:hidden">
      <ul className="flex gap-2">
        {MODULES.map((m) => {
          const active = path === m.href;
          return (
            <li key={m.id}>
              <Link
                href={m.href}
                aria-current={active ? "page" : undefined}
                className={`hud block whitespace-nowrap border px-3 py-2 text-[0.75rem] uppercase tracking-[0.14em] ${
                  active ? "border-amber text-amber" : "border-holo-line text-holo"
                }`}
              >
                {m.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
