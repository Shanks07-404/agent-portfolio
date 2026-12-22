import Link from "next/link";
import { Clock } from "./Clock";
import { PlainToggle } from "./PlainToggle";

export function TopBar({ resume }: { resume: string }) {
  return (
    <header className="relative z-20 flex h-12 shrink-0 items-center gap-4 border-b border-holo-line px-4 lg:px-6">
      <Link href="/ask" className="hud flex items-baseline gap-3">
        <span className="glow text-lg font-semibold tracking-[0.2em] text-holo">VT-3</span>
        <span className="hud-label hidden sm:inline">Personal agent of Vrushank Tipnis</span>
      </Link>
      <div className="ml-auto flex items-center gap-5">
        <PlainToggle />
        <span className="hud-label hidden items-center gap-2 md:flex">
          <span className="size-1.5 rounded-full bg-holo shadow-[0_0_8px_var(--holo)]" /> Systems online
        </span>
        <Clock className="hud-label num hidden sm:inline" />
        <a href={resume} download data-track="cv" className="btn btn-line !min-h-8 !px-3 !py-1 !text-[0.7rem]">
          Download CV
        </a>
      </div>
    </header>
  );
}
