import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
// Vercel's comment toolbar is injected on preview deployments only; production stays strict.
const live = process.env.VERCEL_ENV === "preview" ? " https://vercel.live" : "";

// Static pages can't carry per-request nonces, so inline scripts (Next's RSC
// payload and the pre-paint boot script) are allowed; everything else is
// locked to this origin. See node_modules/next/dist/docs/.../content-security-policy.md
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${live}`,
  `style-src 'self' 'unsafe-inline'${live}`,
  `img-src 'self' data: blob:${live}${live && " https://vercel.com"}`,
  `font-src 'self'${live}${live && " https://assets.vercel.com"}`,
  `connect-src 'self'${live}${live && " wss://ws-us3.pusher.com"}`,
  "worker-src 'self' blob:",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  // the loft opens the quick view in a pop-up frame; only this site's own pages can be framed
  `frame-src 'self'${live}`,
  "manifest-src 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const security = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The site opens on the 3D loft, where VT-3 answers on the monitor. The old pages are gone; their addresses go home.
  async redirects() {
    return ["/ask", "/projects", "/experience", "/skills", "/research", "/contact", "/fit", "/for/:slug*"].map((source) => ({ source, destination: "/", permanent: false }));
  },
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/loft/index.html" }], afterFiles: [], fallback: [] };
  },
  async headers() {
    return [
      { source: "/:path*", headers: security },
      // The quick view may be shown inside the loft's pop-up (same site only).
      {
        source: "/quick",
        headers: [
          { key: "Content-Security-Policy", value: csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'") },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "no-store, max-age=0" },
        ],
      },
      { source: "/admin", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }, { key: "Cache-Control", value: "no-store, max-age=0" }] },
      { source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      // The 3D loft: always revalidate, so a new build is picked up straight away.
      { source: "/loft/:path*", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      // Public, read-only agent endpoints: other sites' tools may fetch them.
      ...["/llms.txt", "/.well-known/agent-card.json", "/mcp", "/a2a"].map((source) => ({
        source,
        headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }],
      })),
    ];
  },
};

export default nextConfig;
