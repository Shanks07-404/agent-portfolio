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
  const slugs = Object.entries(knowledge.companies)
    .filter(([, c]) => c.active)
    .map(([slug]) => ({ slug }));
  // Cache Components needs at least one param; "_" is never a valid slug, so it renders not found.
  return slugs.length ? slugs : [{ slug: "_" }];
}

/** Only real, active entries; never inherited keys like "constructor". */
function find(slug: string) {
  const c = Object.hasOwn(knowledge.companies, slug) ? knowledge.companies[slug] : undefined;
  return c?.active ? c : undefined;
}

export async function generateMetadata({ params }: PageProps<"/for/[slug]">): Promise<Metadata> {
  const c = find((await params).slug);
  return c ? { title: `For ${c.company}: ${c.roleTitle}`, robots: { index: false } } : {};
}

export default async function ForCompany({ params }: PageProps<"/for/[slug]">) {
  const { slug } = await params;
  const c = find(slug);
  if (!c) notFound();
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
