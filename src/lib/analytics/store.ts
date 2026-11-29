import "server-only";

/**
 * Daily counters. Uses Upstash Redis over REST when configured (Vercel
 * Marketplace sets KV_REST_API_URL / KV_REST_API_TOKEN), otherwise an
 * in-memory map so dev, tests and unconfigured deploys still work.
 */
const URL_ = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 60 * 60 * 24 * 400;

export const storeKind: "redis" | "memory" = URL_ && TOKEN ? "redis" : "memory";

type Mem = Map<string, Record<string, number>>;
const g = globalThis as unknown as { __vt3mem?: Mem };
const mem: Mem = (g.__vt3mem ??= new Map());

const key = (day: string) => `vt3:${day}`;
export const today = () => new Date().toISOString().slice(0, 10);

async function pipeline(cmds: (string | number)[][]) {
  const res = await fetch(`${URL_}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`analytics store ${res.status}`);
  return (await res.json()) as { result: unknown }[];
}

export async function increment(fields: [string, number][], day = today()) {
  if (storeKind === "memory") {
    const h = mem.get(key(day)) ?? {};
    for (const [f, n] of fields) h[f] = (h[f] ?? 0) + n;
    mem.set(key(day), h);
    return;
  }
  await pipeline([...fields.map(([f, n]) => ["HINCRBY", key(day), f, n]), ["EXPIRE", key(day), TTL]]);
}

/** How many distinct counters exist for a day (to cap open-ended ones). */
export async function fieldCount(day = today()): Promise<number> {
  if (storeKind === "memory") return Object.keys(mem.get(key(day)) ?? {}).length;
  const [r] = await pipeline([["HLEN", key(day)]]);
  return Number(r?.result ?? 0);
}

const hits = new Map<string, { n: number; until: number }>();

/**
 * Fixed-window counter for rate limiting. `id` is already a one-way hash,
 * and the key expires with the window, so nothing lasting is kept.
 */
export async function hit(id: string, windowSec: number): Promise<number> {
  const k = `vt3:rl:${id}`;
  if (storeKind === "memory") {
    const now = Date.now();
    const cur = hits.get(k);
    const next = cur && cur.until > now ? { n: cur.n + 1, until: cur.until } : { n: 1, until: now + windowSec * 1000 };
    hits.set(k, next);
    if (hits.size > 5000) for (const [kk, v] of hits) if (v.until <= now) hits.delete(kk);
    return next.n;
  }
  // Create the key with its expiry first (no-op if it exists), then count: the key can never outlive its window.
  const out = await pipeline([["SET", k, 0, "EX", windowSec, "NX"], ["INCR", k]]);
  return Number(out[1]?.result ?? 0);
}

export type Day ={ day: string; counts: Record<string, number> };

export async function readDays(n: number): Promise<Day[]> {
  const days = Array.from({ length: n }, (_, i) => new Date(Date.now() - (n - 1 - i) * 86400000).toISOString().slice(0, 10));
  if (storeKind === "memory") return days.map((day) => ({ day, counts: { ...(mem.get(key(day)) ?? {}) } }));
  const out = await pipeline(days.map((d) => ["HGETALL", key(d)]));
  return days.map((day, i) => {
    const flat = (out[i]?.result as string[] | null) ?? [];
    const counts: Record<string, number> = {};
    for (let j = 0; j < flat.length; j += 2) counts[flat[j]] = Number(flat[j + 1]);
    return { day, counts };
  });
}
