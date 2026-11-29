import type { View } from "@/lib/view";

const LEFT = ["langgraph-js", "a2a", "agentic-memory", "rag", "vector-embeddings", "scikit-learn", "signal-processing", "opencv"];
const RIGHT = ["python", "typescript", "fastapi", "nodejs-express", "oauth-oidc", "sse", "websockets", "pandas"];

type Geo = { W: number; H: number; chip: { x: number; y: number; w: number; h: number }; pin: number; gap: number; label: number; num: number; title: number };

// Wide layout for tablet/desktop; compact one keeps labels legible at 375px.
const WIDE: Geo = { W: 540, H: 420, chip: { x: 190, y: 36, w: 160, h: 352 }, pin: 28, gap: 41, label: 13, num: 10, title: 34 };
const COMPACT: Geo = { W: 500, H: 470, chip: { x: 206, y: 20, w: 88, h: 420 }, pin: 22, gap: 49, label: 19, num: 12, title: 30 };

function Diagram({ g, tools, version, idSuffix }: { g: Geo; tools: View["tools"]; version: string; idSuffix: string }) {
  const CHIP = g.chip;
  const PIN_LEN = g.pin;
  const pinY = (i: number) => CHIP.y + 36 + i * g.gap;
  const name = (id: string) => tools.find((t) => t.id === id)?.name ?? id;
  const side = (ids: string[], left: boolean, offset: number) =>
    ids.map((id, i) => {
      const y = pinY(i);
      const edge = left ? CHIP.x : CHIP.x + CHIP.w;
      const tip = left ? edge - PIN_LEN : edge + PIN_LEN;
      const n = left ? i + 1 + offset : offset + (ids.length - i);
      return (
        <g key={id}>
          <line x1={edge} y1={y} x2={tip} y2={y} stroke="currentColor" strokeWidth={1.5} />
          <rect x={tip - 3} y={y - 3} width={6} height={6} fill="var(--vellum)" stroke="currentColor" strokeWidth={1.2} />
          <text className="pin-num" style={{ fontSize: g.num }} x={left ? edge + 8 : edge - 8} y={y + 3.5} textAnchor={left ? "start" : "end"}>
            {n}
          </text>
          <a href={`#tool-${id}`}>
            <text className="pin-label" style={{ fontSize: g.label }} x={left ? tip - 10 : tip + 10} y={y + 4.5} textAnchor={left ? "end" : "start"}>
              {name(id)}
            </text>
          </a>
        </g>
      );
    });

  return (
      <svg viewBox={`0 0 ${g.W} ${g.H}`} className="h-auto w-full" role="group" aria-labelledby={`pinout-title${idSuffix} pinout-desc${idSuffix}`}>
        <title id={`pinout-title${idSuffix}`}>Pinout of part VT-3</title>
        <desc id={`pinout-desc${idSuffix}`}>
          A chip diagram whose sixteen pins are core skills: {[...LEFT, ...RIGHT].map(name).join(", ")}.
        </desc>
        <rect x={CHIP.x} y={CHIP.y} width={CHIP.w} height={CHIP.h} fill="var(--sheet)" stroke="currentColor" strokeWidth={2} />
        <path
          d={`M ${CHIP.x + CHIP.w / 2 - 14} ${CHIP.y} a 14 14 0 0 0 28 0`}
          fill="var(--vellum)"
          stroke="currentColor"
          strokeWidth={2}
        />
        <circle cx={CHIP.x + 18} cy={CHIP.y + 18} r={4} fill="currentColor" />
        <g transform={`translate(${CHIP.x + CHIP.w / 2} ${CHIP.y + CHIP.h / 2}) rotate(-90)`}>
          <text textAnchor="middle" y={-6} style={{ fontVariationSettings: '"wdth" 125', fontWeight: 800, fontSize: g.title }} fill="currentColor">
            VT-3
          </text>
          {g === WIDE ? (
            <text textAnchor="middle" y={20} className="pin-label" style={{ fontSize: 13 }}>
              ML / agentic AI engine, {version}
            </text>
          ) : null}
        </g>
        {side(LEFT, true, 0)}
        {side(RIGHT, false, LEFT.length)}
      </svg>
  );
}

/** The agent as a part: a DIP package whose pins are its capabilities. */
export function Pinout({ tools, version }: { tools: View["tools"]; version: string }) {
  return (
    <figure className="text-ink">
      <div className="hidden sm:block">
        <Diagram g={WIDE} tools={tools} version={version} idSuffix="" />
      </div>
      <div className="sm:hidden">
        <Diagram g={COMPACT} tools={tools} version={version} idSuffix="-c" />
      </div>
      <figcaption className="agent-label mt-1 text-center">fig. 1, pinout. Each pin links to where the skill was used.</figcaption>
    </figure>
  );
}
