import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { knowledge } from "@/lib/knowledge";
import { CompanyGreeter } from "@/components/hud/CompanyGreeter";

/**
 * Tailored application links: /for/<slug>. One static page per active entry
 * in knowledge/companies.json. VT-3 greets the company by name and pins the
 * missions chosen for that role.
 */
export function generateStaticParams() {
  return Object.entries(knowledge.companies)
    .filter(([, c]) => c.active)
    .map(([slug]) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/for/[slug]">): Promise<Metadata> {
  const c = knowledge.companies[(await params).slug];
  return c ? { title: `For ${c.company}: ${c.roleTitle}`, robots: { index: false } } : {};
}

export default async function ForCompany({ params }: PageProps<"/for/[slug]">) {
  const { slug } = await params;
  const c = knowledge.companies[slug];
  if (!c || !c.active) notFound();
  const titles = Object.fromEntries(knowledge.projects.map((p) => [p.id, p.title]));
  return (
    <CompanyGreeter
      slug={slug}
      company={c.company}
      roleTitle={c.roleTitle}
      role={c.role}
      why={c.why}
      pin={c.pin}
      pinTitles={c.pin.map((id) => titles[id] ?? id)}
    />
  );
}
