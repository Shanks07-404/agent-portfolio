import { OG_SIZE, renderCard } from "@/lib/og";
import { moduleCard } from "@/lib/og-pages";

export const alt = "Projects, Vrushank Tipnis";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return renderCard(moduleCard("projects"));
}
