import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

// Fonts are self-hosted from the `geist` package: no network fetch at build time.

export const metadata: Metadata = {
  title: "Vrushank Tipnis · Agent Datasheet",
  description: "ML & Agentic AI Engineer. A self-adaptive portfolio built on a MAPE-K loop.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
