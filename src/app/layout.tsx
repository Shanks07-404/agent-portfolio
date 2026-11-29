import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Self-hosted from @fontsource packages: no network fetch at build time.
const archivo = localFont({
  src: "../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  display: "swap",
});

const hud = localFont({
  src: [
    { path: "../../node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-400-normal.woff2", weight: "400" },
    { path: "../../node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-600-normal.woff2", weight: "600" },
  ],
  variable: "--font-hud",
  display: "swap",
});

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  openGraph: { type: "website", siteName: "Vrushank Tipnis · VT-3", locale: "en_US" },
  twitter: { card: "summary_large_image" },
  title: { default: "Vrushank Tipnis, ML and Agentic AI Engineer", template: "%s · Vrushank Tipnis" },
  description:
    "VT-3, the personal agent of Vrushank Tipnis: ML and agentic AI engineer. Projects, experience, skills and research, tuned to whoever is asking.",
};

export const viewport: Viewport = { themeColor: "#020406" };

// First visit this session, JS on, motion allowed: play the boot sequence.
// Also: put the visitor's persona (tailored link first, then what VT-3 remembers) on <html>
// before paint, so CSS can tune the page with no swap.
const bootScript = `try{var d=document.documentElement,plain=localStorage.getItem("vt3_plain")==="1";if(plain)d.dataset.plain="1";if(!plain&&!localStorage.getItem("vt3_booted")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){d.dataset.boot="play";localStorage.setItem("vt3_booted","1")}var ok=["recruiter","engineer","researcher","curious"],a=new URLSearchParams(location.search).get("as"),p=null;try{p=JSON.parse(localStorage.getItem("vt3_profile")||"{}").persona}catch(e){}var v=ok.indexOf(a)>-1?a:ok.indexOf(p)>-1?p:null;if(v&&!plain)d.dataset.persona=v;if(/^\\/(projects|experience|skills|research|contact|fit)(\\/|$)/.test(location.pathname))d.dataset.module="1"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} ${hud.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
