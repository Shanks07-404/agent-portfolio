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

const hand = localFont({
  src: "../../node_modules/@fontsource/architects-daughter/files/architects-daughter-latin-400-normal.woff2",
  variable: "--font-hand",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vrushank Tipnis, ML and Agentic AI Engineer",
  description:
    "Portfolio of Vrushank Tipnis, presented as an agent datasheet. Multi-agent orchestration, ML pipelines and research on RAG data integrity.",
};

export const viewport: Viewport = { themeColor: "#e9ede6" };

// Opt in to the boot animation before first paint: first visit this session,
// JS on, and motion allowed. Everyone else gets the static sheet.
const bootScript = `try{if(!sessionStorage.getItem("boot")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){document.documentElement.dataset.boot="play";sessionStorage.setItem("boot","1")}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} ${hand.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
