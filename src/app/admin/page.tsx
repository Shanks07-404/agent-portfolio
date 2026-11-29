import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { connection } from "next/server";
import { knowledge } from "@/lib/knowledge";
import { readDays, storeKind, type Day } from "@/lib/analytics/store";
import { ADMIN_COOKIE, keyStrong, tokenOk } from "@/lib/analytics/auth";
import { SOURCE_LABEL, type Source } from "@/lib/analytics/sources";
import { signIn, signOut } from "./actions";

export const metadata: Metadata = { title: "VT-3 telemetry", robots: { index: false, follow: false } };

const MODULES = ["projects", "experience", "skills", "research", "contact"] as const;
const LABEL: Record<string, string> = {
  projects: "Projects", experience: "Experience", skills: "Skills", research: "Research", contact: "Contact",
  recruiter: "Recruiter", engineer: "Engineer", researcher: "Researcher", curious: "Just curious",
  ml: "ML", agents: "Agentic AI", backend: "Backend", research_role: "Research",
  nav: "Navigate", persona: "Identify", report: "Report", cv: "Send CV", forget: "Forget", role: "Role", who: "Ask VT-3", unknown: "Not understood",
  desktop: "Desktop", touch: "Touch",
};

function sum(days: Day[]) {
  const t: Record<string, number> = {};
  for (const d of days) for (const [k, v] of Object.entries(d.counts)) t[k] = (t[k] ?? 0) + v;
  return t;
}

function group(t: Record<string, number>, prefix: string) {
  return Object.entries(t)
    .filter(([k]) => k.startsWith(prefix))
    .map(([k, v]) => [k.slice(prefix.length), v] as [string, number])
    .sort((a, b) => b[1] - a[1]);
}

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

/** The outer loop: what the numbers suggest changing. */
function insights(t: Record<string, number>) {
  const visits = t.visit ?? 0;
  const out: string[] = [];
  if (visits < 5) return ["Not enough visits yet for suggestions. Share a few tailored links and check back."];
  for (const m of MODULES) {
    const r = pct(t[`open:${m}`] ?? 0, visits);
    if (r < 30) out.push(`Only ${r}% of visits open ${LABEL[m]}. Have VT-3 mention it in the greeting, or move it higher on the ring.`);
  }
  const rec = t["persona:recruiter"] ?? 0;
  if (rec >= 3 && pct(t.cv ?? 0, rec) < 30) out.push(`Recruiters identify themselves but few download the CV (${t.cv ?? 0} downloads for ${rec} recruiters). Put the CV button in VT-3's reply to recruiters.`);
  const cmds = group(t, "cmd:").reduce((a, [, v]) => a + v, 0);
  if (cmds >= 5 && pct(t["cmd:unknown"] ?? 0, cmds) > 25) out.push(`${pct(t["cmd:unknown"] ?? 0, cmds)}% of questions weren't answerable from your data. Add the missing facts to the knowledge base.`);
  const tailored = group(t, "company:").reduce((a, [, v]) => a + v, 0);
  const [topSrc, topN] = group(t, "src:")[0] ?? [];
  if (topSrc && topSrc !== "company" && topSrc !== "direct" && pct(topN, visits) > 40 && tailored === 0)
    out.push(`Most visits come from ${SOURCE_LABEL[topSrc as Source] ?? topSrc} but none through tailored links. Put /for/<company> links in your messages there.`);
  if (pct(t["src:direct"] ?? 0, visits) > 50)
    out.push("Over half of visits arrive with no source. Instagram, WhatsApp and many apps hide where people came from: tag your links, e.g. your Instagram bio link as ?src=ig.");
  const top = group(t, "mission:")[0];
  if (top) out.push(`The most-studied mission is ${knowledge.projects.find((p) => p.id === top[0])?.title ?? top[0]}. Make sure it is near the top for every persona.`);
  return out.length ? out : ["Nothing stands out. VT-3's current policy looks fine."];
}

function Bars({ days }: { days: Day[] }) {
  const max = Math.max(1, ...days.map((d) => d.counts.visit ?? 0));
  const w = 100 / days.length;
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-40 w-full" role="img" aria-label="Visits per day">
      {days.map((d, i) => {
        const h = ((d.counts.visit ?? 0) / max) * 36;
        return <rect key={d.day} x={i * w + w * 0.15} y={38 - h} width={w * 0.7} height={Math.max(h, 0.4)} fill="var(--holo)" opacity={h ? 0.85 : 0.2} />;
      })}
      <line x1="0" y1="38.2" x2="100" y2="38.2" stroke="var(--holo-line)" strokeWidth="0.3" />
    </svg>
  );
}

function Table({ title, rows, total, fmt }: { title: string; rows: [string, number][]; total?: number; fmt?: (v: number) => string }) {
  return (
    <section className="holo-panel p-5">
      <h2 className="hud-label">{title}</h2>
      {rows.length ? (
        <ul className="mt-3 space-y-2">
          {rows.slice(0, 8).map(([k, v]) => (
            <li key={k}>
              <div className="flex justify-between text-[0.92rem]">
                <span>{LABEL[k] ?? k}</span>
                <span className="hud num text-holo">
                  {fmt ? fmt(v) : v}
                  {total ? <span className="text-holo-dim"> · {pct(v, total)}%</span> : null}
                </span>
              </div>
              {total ? (
                <div className="mt-1 h-1 bg-holo/10">
                  <div className="h-1 bg-holo" style={{ width: `${pct(v, total)}%` }} />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[0.9rem] text-holo-dim">No data yet.</p>
      )}
    </section>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await connection(); // per-request data: never prerender
  const sp = await searchParams;
  const authed = tokenOk((await cookies()).get(ADMIN_COOKIE)?.value);
  const range = sp.days === "7" ? 7 : sp.days === "90" ? 90 : 30;

  if (!keyStrong()) {
    return (
      <section className="holo-panel mx-auto mt-16 max-w-xl p-6">
        <h1 className="hud text-xl font-semibold tracking-[0.08em]">Telemetry is not configured</h1>
        <p className="mt-3 text-holo-dim">Set an <code>ADMIN_KEY</code> environment variable of at least 16 characters in Vercel (it is your dashboard password), redeploy, then open <code>/admin</code>.</p>
      </section>
    );
  }
  if (!authed) {
    return (
      <form className="holo-panel mx-auto mt-16 max-w-sm p-6" action={signIn}>
        <h1 className="hud text-xl font-semibold tracking-[0.08em]">VT-3 telemetry</h1>
        <p className="mt-2 text-[0.9rem] text-holo-dim">Owner access only.</p>
        <label htmlFor="password" className="hud-label mt-4 block">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-2 h-11 w-full border border-holo-line bg-holo/5 px-3 text-holo-strong focus:border-holo focus:outline-none"
        />
        <button className="btn btn-solid mt-4">Sign in</button>
        {sp.denied ? <p className="mt-3 text-[0.9rem] text-amber">That password is not right.</p> : null}
        {sp.locked ? <p className="mt-3 text-[0.9rem] text-amber">Too many attempts. Try again in 15 minutes.</p> : null}
      </form>
    );
  }

  const days = await readDays(range);
  const t = sum(days);
  const visits = t.visit ?? 0;
  const companies = group(t, "company:").map(([slug, v]) => [knowledge.companies[slug]?.company ?? slug, v] as [string, number]);
  const titles = Object.fromEntries(knowledge.projects.map((p) => [p.id, p.title]));
  const reach = MODULES.map((m) => [m, t[`open:${m}`] ?? 0] as [string, number]);
  const dwell = MODULES.map((m) => [m, Math.round((t[`dwell:${m}`] ?? 0) / Math.max(1, t[`open:${m}`] ?? 0) / 1000)] as [string, number]);
  const k = (n: number) => `/admin?days=${n}`;

  const stats: [string, string | number][] = [
    ["Visits", visits],
    ["Top source", (() => {
      const [src] = group(t, "src:")[0] ?? [];
      return src ? SOURCE_LABEL[src as Source] ?? src : "–";
    })()],
    ["Recruiters", t["persona:recruiter"] ?? 0],
    ["CV downloads", t.cv ?? 0],
    ["Emails", t.email ?? 0],
    ["Tailored link opens", companies.reduce((a, [, v]) => a + v, 0)],
    ["AI agent calls", (t["agent:mcp"] ?? 0) + (t["agent:a2a"] ?? 0)],
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 lg:px-6" data-dashboard>
      <header className="flex flex-wrap items-end gap-4">
        <div>
          <p className="hud-label">VT-3 telemetry</p>
          <h1 className="hud glow mt-1 text-3xl font-semibold tracking-[0.06em]">Who VT-3 met</h1>
          <p className="mt-1 text-[0.92rem] text-holo-dim">Anonymous totals only: no cookies, no IDs, no IPs. Visitors with Do Not Track are never counted.</p>
        </div>
        <nav className="ml-auto flex flex-wrap items-center gap-2" aria-label="Range">
          {[7, 30, 90].map((n) => (
            <a key={n} href={k(n)} aria-current={range === n ? "page" : undefined} className={`btn ${range === n ? "btn-solid" : "btn-line"} !min-h-9 !px-3 !py-1`}>
              {n} days
            </a>
          ))}
          <form action={signOut}>
            <button className="hud ml-2 text-[0.75rem] uppercase tracking-[0.16em] text-holo-dim hover:text-amber">Sign out</button>
          </form>
        </nav>
      </header>

      {storeKind === "memory" ? (
        <p className="holo-panel border-amber p-4 text-[0.92rem] text-amber" data-store="memory">
          Storage is not connected, so these numbers live in server memory and reset on every deploy. Add an Upstash Redis store in Vercel (Storage tab) to keep them.
        </p>
      ) : null}

      <section className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-7">
        {stats.map(([label, v]) => (
          <div key={label} className="holo-panel p-4">
            <p className="hud-label">{label}</p>
            <p className="hud num glow mt-2 text-3xl text-holo-strong" data-stat={label}>
              {v}
            </p>
          </div>
        ))}
      </section>

      <section className="holo-panel p-5">
        <h2 className="hud-label">Visits per day</h2>
        <Bars days={days} />
        <div className="hud-label flex justify-between">
          <span>{days[0].day}</span>
          <span>{days.at(-1)!.day}</span>
        </div>
      </section>

      <section className="holo-panel p-5" data-insights>
        <h2 className="hud-label text-amber">What VT-3 suggests changing</h2>
        <ul className="mt-3 list-[square] space-y-2 pl-5 marker:text-amber">
          {insights(t).map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Table title="Module reach (share of visits)" rows={reach} total={visits} />
        <Table title="Average time in module" rows={dwell} fmt={(v) => `${v}s`} />
        <Table title="Sources" rows={group(t, "src:").map(([k2, v]) => [SOURCE_LABEL[k2 as Source] ?? k2, v])} total={visits} />
        <Table title="Other sites that linked here" rows={group(t, "site:")} />
        <Table title="Your tagged links (?src=)" rows={group(t, "tag:")} />
        <Table title="Who they said they were" rows={group(t, "persona:")} total={group(t, "persona:").reduce((a, [, v]) => a + v, 0)} />
        <Table title="Roles they were hiring for" rows={group(t, "role:").map(([r, v]) => [r === "research" ? "research_role" : r, v])} />
        <Table title="Tailored links opened" rows={companies} />
        <Table title="Most-studied missions" rows={group(t, "mission:").map(([id, v]) => [titles[id] ?? id, v])} />
        <Table title="Build details opened" rows={group(t, "trace:").map(([id, v]) => [titles[id] ?? id, v])} />
        <Table title="What they asked VT-3" rows={group(t, "cmd:")} total={group(t, "cmd:").reduce((a, [, v]) => a + v, 0)} />
        <Table title="Devices" rows={group(t, "dev:")} total={visits} />
      </div>
    </div>
  );
}

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <main className="relative z-10 min-h-svh">
      <Suspense fallback={<p className="hud-label p-8">Loading telemetry…</p>}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
