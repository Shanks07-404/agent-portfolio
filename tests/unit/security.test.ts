import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "unit-test-key-0123456789";

async function fresh() {
  vi.resetModules();
  return import("@/lib/analytics/auth");
}

describe("owner auth", () => {
  beforeEach(() => vi.stubEnv("ADMIN_KEY", KEY));
  afterEach(() => vi.unstubAllEnvs());

  it("accepts only the exact password", async () => {
    const a = await fresh();
    expect(a.passwordOk(KEY)).toBe(true);
    expect(a.passwordOk(KEY + " ")).toBe(false);
    expect(a.passwordOk(KEY.slice(0, -1))).toBe(false);
    expect(a.passwordOk("")).toBe(false);
    expect(a.passwordOk("x".repeat(10000))).toBe(false);
  });

  it("refuses everything when the key is missing or weak", async () => {
    vi.stubEnv("ADMIN_KEY", "short");
    const a = await fresh();
    expect(a.passwordOk("short")).toBe(false);
    expect(a.tokenOk(a.issueToken())).toBe(false);
    vi.stubEnv("ADMIN_KEY", "");
    const b = await fresh();
    expect(b.passwordOk("")).toBe(false);
  });

  it("issues tokens that verify, and rejects tampered, foreign or expired ones", async () => {
    const a = await fresh();
    const t = a.issueToken();
    expect(a.tokenOk(t)).toBe(true);
    const [exp, sig] = t.split(".");
    expect(a.tokenOk(`${Number(exp) + 1}.${sig}`)).toBe(false); // extended expiry
    expect(a.tokenOk(`${exp}.${sig.slice(0, -1)}A`)).toBe(false);
    expect(a.tokenOk(`${exp}.${sig}.x`)).toBe(false);
    expect(a.tokenOk(`${Date.now() - 1000}.${sig}`)).toBe(false);
    expect(a.tokenOk(undefined)).toBe(false);
    expect(a.tokenOk("garbage")).toBe(false);
    vi.stubEnv("ADMIN_KEY", "a-different-key-0123456789");
    const b = await fresh();
    expect(b.tokenOk(t)).toBe(false); // rotating the key signs everyone out
  });

  it("does not use the password as the token signature", async () => {
    const a = await fresh();
    expect(a.issueToken()).not.toContain(KEY);
  });
});

describe("rate limit counter", () => {
  it("counts within a window and resets after it", async () => {
    vi.resetModules();
    const { hit } = await import("@/lib/analytics/store");
    vi.useFakeTimers();
    expect(await hit("unit-a", 1)).toBe(1);
    expect(await hit("unit-a", 1)).toBe(2);
    expect(await hit("unit-b", 1)).toBe(1);
    vi.advanceTimersByTime(1100);
    expect(await hit("unit-a", 1)).toBe(1);
    vi.useRealTimers();
  });
});

describe("event sink", () => {
  async function post(body: unknown, headers: Record<string, string> = {}) {
    const { POST } = await import("@/app/api/t/route");
    const text = typeof body === "string" ? body : JSON.stringify(body);
    return POST(new Request("http://site.test/api/t", { method: "POST", body: text, headers: { host: "site.test", ...headers } }));
  }

  it("accepts well-formed events", async () => {
    expect((await post({ t: "visit", src: "linkedin", dev: "desktop" })).status).toBe(204);
    expect((await post([{ t: "open", m: "projects" }, { t: "cv" }])).status).toBe(204);
  });

  it("rejects malformed, unknown or free-text events", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post({ t: "visit", src: "evil", dev: "desktop" })).status).toBe(400);
    expect((await post({ t: "mission", id: "not-a-real-project" })).status).toBe(400);
    expect((await post({ t: "company", slug: "constructor" })).status).toBe(400);
    expect((await post({ t: "open", m: "projects", extra: "<script>" })).status).toBe(204); // extra keys ignored, never stored
    expect((await post({ t: "dwell", m: "projects", ms: 1e12 })).status).toBe(400);
  });

  it("refuses oversized bodies and cross-site posts", async () => {
    expect((await post("x".repeat(5000))).status).toBe(413);
    expect((await post({ t: "cv" }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await post({ t: "cv" }, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await post({ t: "cv" }, { origin: "http://site.test", "sec-fetch-site": "same-origin" })).status).toBe(204);
  });

  it("rate limits a flood from one client", async () => {
    vi.resetModules();
    const codes: number[] = [];
    for (let i = 0; i < 125; i++) codes.push((await post({ t: "cv" }, { "x-real-ip": "203.0.113.9" })).status);
    expect(codes.filter((c) => c === 204)).toHaveLength(120);
    expect(codes.at(-1)).toBe(429);
  });
});
