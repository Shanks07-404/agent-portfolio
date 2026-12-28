import { expect, test, type Page } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import AxeBuilder from "@axe-core/playwright";

const OLD_PAGES = ["/ask", "/projects", "/experience", "/skills", "/research", "/contact", "/fit", "/for/demo-co"];

test("the site root serves the 3D loft", async ({ request }) => {
  const res = await request.get("/");
  expect(res.status()).toBe(200);
  const html = await res.text();
  expect(html).toContain("night loft");
  expect((await request.get("/loft/app.js")).status()).toBe(200);
  expect(html).toContain('property="og:image"');
  expect(html).toContain('href="/quick"');
});

test("the Work shelf keeps a slot for the industry project", async ({ request }) => {
  expect(await (await request.get("/loft/app.js")).text()).toContain("UAE energy sector");
});

test("the loft loads without CSP violations or script errors", async ({ page }) => {
  test.setTimeout(90_000);
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/", { waitUntil: "load" });
  await page.waitForTimeout(4000);
  expect(problems.filter((p) => !p.includes("WebGL unavailable"))).toEqual([]);
});

async function signInOwner(page: Page) {
  await page.goto("/admin");
  await page.getByLabel("Password").fill("test-key-0123456789");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("[data-dashboard]")).toBeVisible();
}

test("CV is downloadable", async ({ request }) => {
  const res = await request.get("/Vrushank_Tipnis_CV.pdf");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("pdf");
});

test("the old VT-3 pages are gone and their addresses lead home", async ({ request }) => {
  for (const path of OLD_PAGES) {
    const r = await request.get(path, { maxRedirects: 0 });
    expect(r.status(), path).toBe(307);
    expect(r.headers()["location"], path).toBe("/");
  }
});

test.describe("quick view page", () => {
  test("no horizontal overflow", async ({ page }) => {
    await page.goto("/quick");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
  test("no serious or critical axe violations", async ({ page }) => {
    await page.goto("/quick");
    const { violations } = await new AxeBuilder({ page }).analyze();
    const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
});

test.describe("VT-3 on the loft's monitor", () => {
  test("answers from his records, links the proof, and won't make things up", async ({ request }) => {
    const ask = async (q: string) => (await request.post("/api/ask", { data: { q } })).json();
    const grad = await ask("When does he graduate?");
    expect(grad.known).toBe(true);
    expect(grad.text).toContain("Aug 2028");
    expect(grad.records).toBeGreaterThan(10);
    const tc = await ask("what did he build at technocit?");
    expect(tc.text).toContain("TechnoCIT");
    expect(tc.links.length).toBeGreaterThan(0);
    for (const l of tc.links) expect(new URL(l.url).pathname).toBe("/quick");
    const torch = await ask("Does he know PyTorch?");
    expect(torch.text).toContain("won't claim it");
  });

  test("the answer endpoint rejects junk and cross-site posts", async ({ request }) => {
    expect((await request.post("/api/ask", { data: { q: "" } })).status()).toBe(400);
    expect((await request.post("/api/ask", { headers: { "content-type": "application/json" }, data: "{nope" })).status()).toBe(400);
    expect((await request.post("/api/ask", { data: { q: "hi" }, headers: { "sec-fetch-site": "cross-site" } })).status()).toBe(403);
    expect((await request.get("/api/ask")).status()).toBe(405);
  });

  test("type on the monitor: the question goes to VT-3 and the sources appear", async ({ page }) => {
    test.setTimeout(300_000); // software WebGL in CI is slow
    await page.goto("/");
    await expect(page.locator("#termIn")).toHaveCount(1);
    const ready = await page.waitForFunction(() => (window as unknown as { __loft?: unknown }).__loft, null, { timeout: 60_000 }).then(() => true, () => false);
    test.skip(!ready, "no WebGL in this browser");
    await page.waitForTimeout(9000); // the intro
    await page.evaluate(() => (window as unknown as { __loft: { openPage: (k: string) => void } }).__loft.openPage("Monitors"));
    await expect(page.locator("#termBar")).toHaveClass(/on/, { timeout: 10_000 });
    const asked = page.waitForResponse((r) => r.url().endsWith("/api/ask"));
    await page.focus("#termIn");
    await page.fill("#termIn", "what did he build at technocit?"); // one input event: typing key by key stalls under software WebGL in CI
    await page.keyboard.press("Enter");
    expect((await asked).status()).toBe(200);
    await expect(page.locator("#termChips")).toContainText("quick view", { timeout: 20_000 });
    await page.keyboard.press("Escape");
    await expect(page.locator("#termBar")).not.toHaveClass(/on/, { timeout: 20_000 });
  });
});

test.describe("agent identity: llms.txt, A2A, MCP", () => {
  test.describe.configure({ mode: "serial" });
  test("llms.txt briefs AI tools from the knowledge base", async ({ request }) => {
    const r = await request.get("/llms.txt");
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("text/markdown");
    expect(r.headers()["access-control-allow-origin"]).toBe("*");
    const body = await r.text();
    expect(body).toMatch(/^# Vrushank Tipnis/);
    expect(body).toContain("Aug 2028");
    expect(body).toContain("## Projects");
    expect(body).toContain("/mcp");
    expect(body).not.toMatch(/demo co/i);
  });

  test("A2A agent card follows the 1.0 shape", async ({ request }) => {
    const card = await (await request.get("/.well-known/agent-card.json")).json();
    for (const k of ["name", "description", "supportedInterfaces", "version", "capabilities", "defaultInputModes", "defaultOutputModes", "skills"]) expect(card, k).toHaveProperty(k);
    expect(card.supportedInterfaces[0]).toMatchObject({ protocolBinding: "JSONRPC", protocolVersion: "1.0" });
    expect(card.supportedInterfaces[0].url).toMatch(/\/a2a$/);
    for (const s of card.skills) for (const k of ["id", "name", "description", "tags"]) expect(s, k).toHaveProperty(k);
  });

  test("A2A SendMessage answers from his data (1.0 and 0.3)", async ({ request }) => {
    const v1 = await request.post("/a2a", {
      headers: { "A2A-Version": "1.0" },
      data: { jsonrpc: "2.0", id: 7, method: "SendMessage", params: { message: { messageId: "x", role: "ROLE_USER", parts: [{ text: "When does he graduate?" }] } } },
    });
    const b1 = await v1.json();
    expect(b1.id).toBe(7);
    expect(b1.result.message.role).toBe("ROLE_AGENT");
    expect(b1.result.message.parts[0].text).toContain("Aug 2028");
    const v03 = await (
      await request.post("/a2a", { data: { jsonrpc: "2.0", id: 8, method: "message/send", params: { message: { kind: "message", messageId: "y", role: "user", parts: [{ kind: "text", text: "Does he know PyTorch?" }] } } } })
    ).json();
    expect(v03.result.kind).toBe("message");
    expect(v03.result.parts[0].text).toContain("won't claim it");
    const unknown = await (await request.post("/a2a", { data: { jsonrpc: "2.0", id: 9, method: "GetTask", params: {} } })).json();
    expect(unknown.error.code).toBe(-32601);
  });

  test("MCP server works with the official MCP client", async ({ baseURL }) => {
    const client = new Client({ name: "e2e", version: "1.0.0" });
    await client.connect(new StreamableHTTPClientTransport(new URL("/mcp", baseURL)));
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(["ask_about_vrushank", "get_profile", "get_project", "list_projects"]);
    for (const t of tools) expect(t.annotations?.readOnlyHint).toBe(true);
    const ask = await client.callTool({ name: "ask_about_vrushank", arguments: { question: "Can he work in the UAE?" } });
    expect((ask.content as { text: string }[])[0].text).toContain("Open to roles in the UAE");
    const prof = await client.callTool({ name: "get_profile", arguments: {} });
    expect((prof.structuredContent as { education: { graduation: string } }).education.graduation).toBe("Aug 2028");
    const list = await client.callTool({ name: "list_projects", arguments: { type: "research" } });
    expect((list.structuredContent as { projects: { type: string }[] }).projects.every((p) => p.type === "Research")).toBe(true);
    const bad = await client.callTool({ name: "get_project", arguments: { id: "nope" } }).catch((e) => ({ isError: true, e }));
    expect(bad.isError).toBe(true);
    await client.close();
  });

  test("agent endpoints reject junk", async ({ request }) => {
    expect((await request.get("/mcp")).status()).toBe(405);
    expect((await request.get("/a2a")).status()).toBe(405);
    expect((await request.post("/mcp", { headers: { "content-type": "application/json" }, data: "{not json" })).status()).toBe(400);
    expect((await request.post("/mcp", { data: "x".repeat(20000) })).status()).toBe(413);
    expect((await request.post("/a2a", { data: [{ jsonrpc: "2.0", id: 1, method: "SendMessage" }] })).status()).toBe(400);
    const pre = await request.fetch("/mcp", { method: "OPTIONS" });
    expect(pre.status()).toBe(204);
    expect(pre.headers()["access-control-allow-origin"]).toBe("*");
  });
});

test.describe("anonymous analytics + dashboard", () => {
  test("event sink validates strictly", async ({ request }) => {
    expect((await request.post("/api/t", { data: "not json" })).status()).toBe(400);
    expect((await request.post("/api/t", { data: JSON.stringify({ t: "visit", src: "evil.com", dev: "desktop" }) })).status()).toBe(400);
    expect((await request.post("/api/t", { data: JSON.stringify({ t: "mission", id: "<script>" }) })).status()).toBe(400);
    expect((await request.post("/api/t", { data: JSON.stringify({ t: "cv" }) })).status()).toBe(204);
  });

  test("loft visits are counted and shown on the dashboard", async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript(() => localStorage.setItem("vt3_analytics_test", "1"));
    await signInOwner(page);
    await page.goto("/admin?days=7");
    const before = Number(await page.locator('[data-stat="Visits"]').textContent());
    const sent = page.waitForRequest((r) => r.url().endsWith("/api/t"), { timeout: 30_000 });
    await page.goto("/");
    await sent;
    await page.waitForTimeout(800);
    await page.goto("/admin?days=7");
    await expect.poll(async () => Number(await page.locator('[data-stat="Visits"]').textContent())).toBeGreaterThan(before);
    await expect(page.locator("[data-insights]")).toBeVisible();
  });

  test("dashboard is owner-only: password login, httpOnly session, sign out", async ({ page, context }) => {
    await page.goto("/admin?key=test-key-0123456789");
    await expect(page.locator("[data-dashboard]")).toHaveCount(0);
    await page.getByLabel("Password").fill("wrong");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("That password is not right")).toBeVisible();
    await signInOwner(page);
    await expect(page.locator("[data-dashboard]")).toBeVisible();
    const c = (await context.cookies()).find((x) => x.name === "vt3_owner");
    expect(c?.httpOnly).toBe(true);
    expect(await page.evaluate(() => document.cookie)).not.toContain("vt3_owner");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByLabel("Password")).toBeVisible();
  });

  test("no link to the dashboard anywhere on the public site", async ({ page }) => {
    for (const path of ["/", "/quick"]) {
      await page.goto(path);
      expect(await page.locator('a[href*="admin"]').count()).toBe(0);
    }
  });

  test("Do Not Track: nothing is sent", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("vt3_analytics_test", "1");
      Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1" });
    });
    const sent: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/t")) sent.push(r.url());
    });
    await page.goto("/");
    await page.waitForTimeout(4000);
    expect(sent).toEqual([]);
  });
});

test.describe("security", () => {
  test("security headers are set on pages", async ({ request }) => {
    const r = await request.get("/");
    const h = r.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["content-security-policy"]).toContain("object-src 'none'");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["strict-transport-security"]).toContain("max-age=");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toContain("camera=()");
    expect(h["x-powered-by"]).toBeUndefined();
    const a = await request.get("/admin");
    expect(a.headers()["x-robots-tag"]).toContain("noindex");
    expect(a.headers()["cache-control"]).toContain("no-store");
  });

  test("no CSP violations or console errors on the pages", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(e.message));
    for (const p of ["/quick", "/admin"]) {
      await page.goto(p);
      await page.waitForLoadState("networkidle");
    }
    expect(problems).toEqual([]);
  });

  test("robots.txt does not advertise the dashboard", async ({ request }) => {
    const body = await (await request.get("/robots.txt")).text();
    expect(body).not.toContain("admin");
    expect(body).toContain("/api/");
  });

  test("event sink refuses cross-site posts and huge bodies", async ({ request }) => {
    expect((await request.post("/api/t", { data: { t: "cv" }, headers: { origin: "https://evil.example" } })).status()).toBe(403);
    expect((await request.post("/api/t", { data: "x".repeat(6000) })).status()).toBe(413);
    expect((await request.get("/api/t")).status()).toBe(405);
  });

  test("a forged or old session cookie does not open the dashboard", async ({ page, context }) => {
    await context.addCookies([
      { name: "vt3_owner", value: `${Date.now() + 86400000}.forged`, domain: "localhost", path: "/admin" },
    ]);
    await page.goto("/admin");
    await expect(page.locator("[data-dashboard]")).toHaveCount(0);
    await expect(page.getByLabel("Password")).toBeVisible();
  });
});

test.describe("recruiter shortcuts", () => {
  test("the loft shows the title, a summary line, CV and Quick view under the name", async ({ request }) => {
    const html = await (await request.get("/")).text();
    expect(html).toContain("AI/ML engineer");
    expect(html).toContain('id="cvBtn" href="/Vrushank_Tipnis_CV.pdf"');
    expect(html).toContain('id="qvBtn" href="/quick"');
    expect((await request.get("/Vrushank_Tipnis_CV.pdf")).headers()["content-type"]).toContain("application/pdf");
  });

  test("the quick view lists experience, research, projects and skills", async ({ page }) => {
    await page.goto("/quick");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vrushank Tipnis");
    for (const h of ["Experience", "Research", "Projects", "Skills", "Education"]) await expect(page.getByRole("heading", { name: h, level: 2 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Download CV" }).first()).toHaveAttribute("href", "/Vrushank_Tipnis_CV.pdf");
  });

  test("only the quick view may be framed, and only by this site", async ({ request }) => {
    const q = (await request.get("/quick")).headers();
    expect(q["content-security-policy"]).toContain("frame-ancestors 'self'");
    expect(q["x-frame-options"]).toBe("SAMEORIGIN");
    const home = (await request.get("/")).headers();
    expect(home["content-security-policy"]).toContain("frame-src 'self'");
    expect(home["x-frame-options"]).toBe("DENY");
  });
});
