import { buildView } from "@/lib/view";
import { Boot } from "@/components/hud/Boot";
import { TopBar } from "@/components/hud/TopBar";
import { Core } from "@/components/hud/Core";
import { OperatorScan } from "@/components/hud/OperatorScan";
import { WhyHire } from "@/components/hud/WhyHire";
import { buildKB } from "@/lib/vt3/kb";
import { Principal } from "@/components/hud/Principal";
import { CommandBar } from "@/components/hud/CommandBar";
import { MobileModules } from "@/components/hud/MobileModules";
import { SessionTracker } from "@/components/hud/SessionTracker";
import { RouteState } from "@/components/hud/RouteState";

/**
 * The HUD frame stays mounted across every page: the core keeps spinning and
 * VT-3 keeps talking while modules open and close in the centre.
 */
export default function HudLayout({ children }: LayoutProps<"/">) {
  const view = buildView();
  return (
    <div className="hud-shell relative z-10 flex min-h-svh flex-col lg:h-svh lg:overflow-hidden">
      <a href="#vt3-input" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-holo focus:p-3 focus:text-bg">
        Skip to the command line
      </a>
      <Boot />
      <TopBar resume={view.agent.contact.resume} />
      <main className="grid flex-1 scroll-pb-48 gap-5 px-4 pb-10 pt-5 lg:min-h-0 lg:pb-5 grid-cols-1 lg:grid-cols-[18.5rem_minmax(0,1fr)_20rem] lg:gap-6 lg:px-6">
        <aside className="order-3 min-w-0 lg:order-1 lg:min-h-0 lg:overflow-y-auto">
          <div className="space-y-4">
            <WhyHire view={view} />
            <OperatorScan totalMissions={view.projects.length} />
          </div>
        </aside>
        <section className="hud-stage relative order-1 flex min-w-0 flex-col items-center lg:order-2 lg:min-h-0 lg:justify-center" aria-label="VT-3">
          <div className="core-wrap w-full max-w-[11rem] sm:max-w-[26rem] lg:max-w-[min(100%,calc(100svh-16rem),40rem)]">
            <Core />
          </div>
          <MobileModules />
          {children}
        </section>
        <aside className="order-2 min-w-0 lg:order-3 lg:min-h-0 lg:overflow-y-auto">
          <Principal view={view} />
        </aside>
      </main>
      <CommandBar
        resume={view.agent.contact.resume}
        totalMissions={view.projects.length}
        kb={buildKB(view)}
        companies={Object.entries(view.companies)
          .filter(([, c]) => c.active)
          .map(([slug, c]) => ({ slug, name: c.company }))}
      />
      <SessionTracker />
      <RouteState />
    </div>
  );
}
