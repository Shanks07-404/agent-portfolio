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
  title: { default: "Vrushank Tipnis, AI/ML Engineer", template: "%s · Vrushank Tipnis" },
  description:
    "Vrushank Tipnis, AI/ML engineer. Walk around a 3D loft of his projects and research, and ask VT-3, his agent, on the monitor.",
};

export const viewport: Viewport = { themeColor: "#020406" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} ${hud.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
