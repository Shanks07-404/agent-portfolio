/** Where a visit came from, as a coarse, non-identifying category. */
export const SOURCES = [
  "direct", "linkedin", "instagram", "x", "facebook", "threads", "github", "google", "bing", "duckduckgo",
  "youtube", "reddit", "whatsapp", "telegram", "discord", "slack", "email", "company", "other",
] as const;
export type Source = (typeof SOURCES)[number];

const HOSTS: [RegExp, Source][] = [
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
  [/(^|\.)(instagram\.com|l\.instagram\.com)$/, "instagram"],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "x"],
  [/(^|\.)(facebook\.com|fb\.com|l\.facebook\.com|m\.facebook\.com)$/, "facebook"],
  [/(^|\.)threads\.(net|com)$/, "threads"],
  [/(^|\.)github\.(com|io)$/, "github"],
  [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)(reddit\.com|redd\.it)$/, "reddit"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
  [/(^|\.)(telegram\.org|t\.me)$/, "telegram"],
  [/(^|\.)(discord\.com|discord\.gg)$/, "discord"],
  [/(^|\.)slack\.com$/, "slack"],
  [/(^|\.)(mail\.google\.com|outlook\.live\.com|outlook\.office\.com|mail\.yahoo\.com)$/, "email"],
];

/** Names people put in ?src= / ?ref= / utm_source tags. */
const TAGS: Record<string, Source> = {
  li: "linkedin", linkedin: "linkedin", ig: "instagram", insta: "instagram", instagram: "instagram",
  x: "x", twitter: "x", fb: "facebook", facebook: "facebook", threads: "threads", gh: "github", github: "github",
  yt: "youtube", youtube: "youtube", reddit: "reddit", wa: "whatsapp", whatsapp: "whatsapp", tg: "telegram",
  telegram: "telegram", discord: "discord", slack: "slack", email: "email", mail: "email", cv: "email", resume: "email",
};

export const SOURCE_LABEL: Record<Source, string> = {
  direct: "Direct / unknown", linkedin: "LinkedIn", instagram: "Instagram", x: "X / Twitter", facebook: "Facebook",
  threads: "Threads", github: "GitHub", google: "Google", bing: "Bing", duckduckgo: "DuckDuckGo", youtube: "YouTube",
  reddit: "Reddit", whatsapp: "WhatsApp", telegram: "Telegram", discord: "Discord", slack: "Slack", email: "Email",
  company: "Tailored link", other: "Other sites",
};

export const HOST_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
export const TAG_RE = /^[a-z0-9][a-z0-9_-]{0,30}$/;

/**
 * Decide the source. A tag in the URL wins (apps like Instagram and WhatsApp
 * often hide the referrer), then the referrer's host.
 */
export function classify(opts: { tag?: string | null; referrer?: string; selfHost?: string; path?: string }): {
  src: Source;
  host?: string;
  tag?: string;
} {
  if (opts.path?.startsWith("/for/")) return { src: "company" };
  const tag = opts.tag?.toLowerCase().trim();
  if (tag && TAG_RE.test(tag)) return { src: TAGS[tag] ?? "other", tag };
  let host = "";
  try {
    host = new URL(opts.referrer ?? "").hostname.toLowerCase().replace(/^www\./, "");
  } catch {}
  if (!host || host === opts.selfHost) return { src: "direct" };
  for (const [re, src] of HOSTS) if (re.test(host)) return { src };
  return HOST_RE.test(host) && host.length <= 60 ? { src: "other", host } : { src: "other" };
}
