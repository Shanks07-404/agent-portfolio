import Link from "next/link";
import { KIND_NAMES, type View } from "@/lib/view";
import type { Project } from "@/lib/knowledge";

/** A tool, coloured by its skill category, linking to its row on the Skills page. */
export function ToolChip({ id, view }: { id: string; view: View }) {
  const t = view.toolById.get(id);
  return (
    <Link href={`/skills#tool-${id}`} className="chip" data-c={t?.category} data-tool-chip={id}>
      {t?.name ?? id}
    </Link>
  );
}

/** Project type (Industry, Research, ...): a solid badge, never confused with a skill chip. */
export function KindBadge({ kind }: { kind: Project["kind"] }) {
  return (
    <span className="badge" data-c={kind} data-kind-badge={kind}>
      {KIND_NAMES[kind]}
    </span>
  );
}

/** A link to a project, marked with its type colour. */
export function ProjectLink({ p }: { p: Project }) {
  return (
    <Link href={`/projects#project-${p.id}`} className="inline-flex items-center gap-2 text-holo underline decoration-holo-line underline-offset-[3px] hover:decoration-holo" data-c={p.kind}>
      <span className="swatch !size-2" aria-hidden />
      {p.title}
    </Link>
  );
}
