import type { View } from "@/lib/view";
import { Pinout } from "./Pinout";
import { HeroVisual } from "./hero3d/HeroVisual";
import { Narration } from "./Narration";

/**
 * Pinned hero (desktop): the text column stays put while scrolling opens the
 * agent core. On small screens it is a normal block with the core below the text.
 */
export function Hero({ view }: { view: View }) {
  const { agent, hero, tools } = view;

  return (
    <header id="top" data-hero className="relative lg:h-[180vh]">
      <div className="relative py-8 md:py-12 lg:sticky lg:top-14 lg:flex lg:h-[calc(100vh-3.5rem)] lg:items-center lg:py-0">
        <div className="lg:w-[46%]">
          <div className="relative z-10">
            <h1 className="display text-[clamp(3.2rem,8.5vw,6.25rem)]">
              Vrushank
              <br />
              Tipnis
            </h1>
            <p className="w-semi mt-5 max-w-xl text-[1.3rem] leading-snug font-medium md:text-[1.35rem]" data-slot="hero-subtitle">
              {hero.default.subtitle}
            </p>
          </div>

          {/* Mobile: in flow between headline and actions. Desktop: fills the right side. */}
          <div className="my-2 lg:absolute lg:inset-y-0 lg:right-[min(0px,calc((72rem-100vw)/2-2rem))] lg:my-0 lg:w-[60%]">
            <HeroVisual fallback={<Pinout tools={tools} version={agent.version} />} />
          </div>

          <div className="relative z-10">
            <Narration />
            <p className="mt-4 text-ink-soft">
              {agent.education.degree}, {agent.education.school}. Based in {agent.location}.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a className="btn btn-solid" href={`mailto:${agent.contact.email}`}>
                Email me
              </a>
              <a className="btn btn-line" href={agent.contact.resume} download>
                Download CV
              </a>
            </div>
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[0.95rem]">
              <a className="link" href={agent.contact.github}>
                GitHub
              </a>
              {agent.contact.linkedin ? (
                <a className="link" href={agent.contact.linkedin}>
                  LinkedIn
                </a>
              ) : null}
              <span className="text-ink-soft">{agent.contact.email}</span>
            </p>
            <p className="w-condensed mt-5 flex items-center gap-2 text-[0.95rem] font-semibold">
              <span aria-hidden className="inline-block size-2.5 bg-redline" />
              {agent.availability}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
