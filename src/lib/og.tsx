import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Link-preview cards (LinkedIn, WhatsApp, X, Slack). 1200×630, the size every network expects. */
export const OG_SIZE = { width: 1200, height: 630 };

const font = (f: string) => readFile(join(process.cwd(), "assets/og", f));
const fonts = Promise.all([font("chakra-petch-latin-600-normal.woff"), font("archivo-latin-400-normal.woff"), font("archivo-latin-500-normal.woff")]);

const C = { bg: "#020406", holo: "#7fdcff", strong: "#c9f1ff", dim: "rgba(127,220,255,0.62)", line: "rgba(127,220,255,0.28)", amber: "#ffb547" };

export type Card = {
  /** small line above the title, e.g. "Projects" */
  kicker: string;
  title: string;
  subtitle: string;
  /** up to 3 short facts along the bottom */
  facts?: { stat: string; label: string; color?: string }[];
  /** the amber availability line */
  status?: string;
};

function Rings() {
  // The VT-3 core, simplified: concentric rings, one amber arc, a bright centre.
  const ring = (d: number, w: number, color: string, dash?: boolean) => (
    <div
      style={{
        position: "absolute",
        width: d,
        height: d,
        left: (520 - d) / 2,
        top: (520 - d) / 2,
        borderRadius: 9999,
        border: `${w}px ${dash ? "dashed" : "solid"} ${color}`,
      }}
    />
  );
  return (
    <div style={{ position: "absolute", right: -90, top: 55, width: 520, height: 520, display: "flex" }}>
      {ring(520, 1, C.line)}
      {ring(470, 2, "rgba(127,220,255,0.45)", true)}
      {ring(410, 7, "rgba(127,220,255,0.75)")}
      <div
        style={{
          position: "absolute",
          width: 410,
          height: 410,
          left: 55,
          top: 55,
          borderRadius: 9999,
          border: "7px solid transparent",
          borderTopColor: C.amber,
          transform: "rotate(28deg)",
        }}
      />
      {ring(300, 2, "rgba(127,220,255,0.55)", true)}
      {ring(220, 1.5, C.holo)}
      <div
        style={{
          position: "absolute",
          width: 120,
          height: 120,
          left: 200,
          top: 200,
          borderRadius: 9999,
          background: "radial-gradient(circle, rgba(201,241,255,0.95) 0%, rgba(127,220,255,0.35) 45%, rgba(127,220,255,0) 72%)",
        }}
      />
    </div>
  );
}

export async function renderCard(card: Card) {
  const [chakra, archivo, archivoMed] = await fonts;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: `radial-gradient(circle at 80% 50%, rgba(20,60,80,0.55), ${C.bg} 60%)`,
          color: C.strong,
          padding: "56px 64px",
          position: "relative",
          fontFamily: "Archivo",
        }}
      >
        <Rings />
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontFamily: "Chakra", fontSize: 26, letterSpacing: 6, color: C.holo }}>
          <span>VT-3</span>
          <span style={{ fontSize: 18, letterSpacing: 4, color: C.dim }}>PERSONAL AGENT OF VRUSHANK TIPNIS</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 70, maxWidth: 760 }}>
          <div style={{ fontFamily: "Chakra", fontSize: 22, letterSpacing: 3, color: C.dim, textTransform: "uppercase" }}>{card.kicker}</div>
          <div style={{ fontFamily: "Chakra", fontSize: card.title.length > 18 ? 64 : 80, lineHeight: 1.02, marginTop: 14, color: C.strong }}>{card.title}</div>
          <div style={{ fontSize: 30, lineHeight: 1.3, marginTop: 20, color: C.holo, fontWeight: 500 }}>{card.subtitle}</div>
          {card.status ? (
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 22, fontFamily: "Chakra", fontSize: 22, letterSpacing: 3, color: C.amber, textTransform: "uppercase" }}>
              <div style={{ width: 12, height: 12, background: C.amber, transform: "rotate(45deg)" }} />
              {card.status}
            </div>
          ) : null}
        </div>

        {card.facts?.length ? (
          <div style={{ display: "flex", gap: 40, marginTop: "auto", borderTop: `1px solid ${C.line}`, paddingTop: 26, maxWidth: 1000 }}>
            {card.facts.slice(0, 3).map((f) => (
              <div key={f.label} style={{ display: "flex", alignItems: "baseline", gap: 14, maxWidth: 300 }}>
                <span style={{ fontFamily: "Chakra", fontSize: 44, color: f.color ?? C.holo }}>{f.stat}</span>
                <span style={{ fontSize: 20, lineHeight: 1.25, color: C.strong }}>{f.label}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Chakra", data: chakra, weight: 600, style: "normal" },
        { name: "Archivo", data: archivo, weight: 400, style: "normal" },
        { name: "Archivo", data: archivoMed, weight: 500, style: "normal" },
      ],
    },
  );
}
