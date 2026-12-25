import { expect, test, type Locator, type Page } from "@playwright/test";
import projects from "../../knowledge/projects.json";
import limitations from "../../knowledge/limitations.json";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import AxeBuilder from "@axe-core/playwright";

const PAGES = ["/ask", "/projects", "/experience", "/skills", "/research", "/contact", "/fit"];

test("the site root serves the 3D loft", async ({ request }) => {
  const res = await request.get("/");
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain("night loft");
  const app = await request.get("/loft/app.js");
  expect(app.status()).toBe(200);
  const html = await res.text();
  expect(html).toContain('property="og:image"');
  expect(html).toContain('href="/ask"');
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

async function inViewport(page: Page, loc: Locator) {
  const vh = page.viewportSize()!.height;
  const box = await loc.boundingBox();
  expect(box, "element rendered").not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(vh);
}

async function command(page: Page, text: string) {
  await page.fill("#vt3-input", text);
  await page.keyboard.press("Enter");
}

async function signInOwner(page: Page) {
  await page.goto("/admin");
  await page.getByLabel("Password").fill("test-key-0123456789");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("[data-dashboard]")).toBeVisible();
}

async function skipBoot(page: Page) {
  await page.evaluate(() => document.documentElement.removeAttribute("data-boot"));
}

test.describe("HUD home", () => {
  test("name, role and contact are visible without scrolling", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toHaveText("Vrushank Tipnis");
    await inViewport(page, page.getByRole("link", { name: "Email him" }));
    await inViewport(page, page.getByRole("link", { name: "Download CV" }));
  });

  test("VT-3 greets the operator", async ({ page }) => {
    await page.goto("/ask");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("VT-3 online", { timeout: 8000 });
  });

  test("boot plays on the first ever visit only, and can be skipped", async ({ page }) => {
    await page.goto("/ask");
    await expect(page.locator("html")).toHaveAttribute("data-boot", "play");
    await page.locator(".boot").click();
    await expect(page.locator("html")).not.toHaveAttribute("data-boot", /.*/);
    await page.reload();
    await expect(page.locator("html")).not.toHaveAttribute("data-boot", /.*/);
  });

  test("identifying by command tunes the scan and the projects", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    await command(page, "I'm a recruiter");
    await expect(page.locator("[data-scan]")).toContainText("Recruiter");
    await command(page, "show projects");
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.locator("html")).toHaveAttribute("data-persona", "recruiter");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Projects, sorted for a recruiter", { timeout: 8000 });
  });

  test("identity buttons and forget", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    await page.locator('[data-scan] [data-persona="engineer"]').click();
    await expect(page.locator("[data-scan]")).toContainText("Engineer");
    await page.getByRole("button", { name: "Forget me" }).click();
    await expect(page.locator("[data-scan]")).toContainText("Not sure yet");
    expect(await page.evaluate(() => document.cookie)).not.toContain("vt3_persona=engineer");
  });

  test("remembers a returning visitor", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    await page.locator('[data-scan] [data-persona="researcher"]').click();
    await page.goto("/ask");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Welcome back", { timeout: 8000 });
  });

  test("unknown commands get an honest answer", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    await command(page, "make me a sandwich");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("don't have that on file", { timeout: 8000 });
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("no boot, no WebGL", async ({ page }) => {
      await page.goto("/ask");
      await expect(page.locator("html")).not.toHaveAttribute("data-boot", /.*/);
      await page.mouse.move(300, 300);
      await page.waitForTimeout(1000);
      await expect(page.locator("canvas")).toHaveCount(0);
    });
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("name and modules are reachable", async ({ page }) => {
      await page.goto("/ask");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vrushank Tipnis");
      await expect(page.getByRole("navigation", { name: "Modules list" }).getByRole("link", { name: /Projects/ })).toHaveAttribute("href", "/projects");
    });
  });
});

test.describe("modules", () => {
  for (const [path, title] of [
    ["/projects", "Projects"],
    ["/experience", "Experience"],
    ["/skills", "Skills"],
    ["/research", "Research"],
    ["/contact", "Contact"],
  ] as const) {
    test(`${path} opens its panel`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("[data-panel]").getByRole("heading", { level: 2, name: title })).toBeVisible();
    });
  }

  const firstShown = (page: Page) =>
    page.$$eval("[data-project]", (els) =>
      els
        .map((e) => [e.getAttribute("data-project"), e.getBoundingClientRect().top, e.getBoundingClientRect().left] as const)
        .sort((a, b) => a[1] - b[1] || a[2] - b[2])[0][0],
    );

  test("recruiter order: industry first, with VT-3 notes", async ({ page }) => {
    await page.goto("/projects?as=recruiter");
    expect(await firstShown(page)).toBe("agent-builder-platform");
    await expect(page.locator('[data-note-for="recruiter"]').first()).toBeVisible();
    await expect(page.locator('[data-note-for="engineer"]').first()).toBeHidden();
  });

  test("researcher order: research first", async ({ page }) => {
    await page.goto("/projects?as=researcher");
    expect(await firstShown(page)).toBe("rag-ids-integrity");
  });

  test("engineer order opens traces", async ({ page }) => {
    await page.goto("/projects?as=engineer");
    await expect(page.locator('[data-project="agent-builder-platform"] details')).toHaveAttribute("open", "");
  });

  test("identifying reorders live, no reload", async ({ page }) => {
    await page.goto("/projects");
    await skipBoot(page);
    await command(page, "I'm a researcher");
    await expect.poll(() => firstShown(page)).toBe("rag-ids-integrity");
  });

  test("draft content never reaches production", async ({ page }) => {
    // Whatever is marked "draft" in the knowledge base stays off the production build.
    const all = projects as { id: string; status?: string }[];
    await page.goto("/projects");
    await expect(page.locator("[data-project]")).toHaveCount(all.filter((p) => p.status !== "draft").length);
    for (const p of all.filter((p) => p.status === "draft")) await expect(page.locator(`[data-project="${p.id}"]`)).toHaveCount(0);
  });

  test("the failure log is published on Research", async ({ page }) => {
    await page.goto("/research");
    await expect(page.getByRole("heading", { name: "What went wrong, and the fix" })).toBeVisible();
    for (const l of (limitations as { title: string; status?: string }[]).filter((l) => l.status !== "draft"))
      await expect(page.getByText(l.title)).toBeVisible();
  });

  test("skill rows link to projects that exist", async ({ page }) => {
    await page.goto("/skills");
    const hrefs = await page.$$eval('[data-tool] a[href^="/projects#project-"]', (as) => as.map((a) => a.getAttribute("href")!));
    expect(hrefs.length).toBeGreaterThan(10);
    await page.goto("/projects");
    for (const h of new Set(hrefs)) await expect(page.locator(h.replace("/projects", ""))).toHaveCount(1);
    // and clicking one lands on that project
    await page.goto("/skills");
    const a = page.locator('[data-tool="flask"] a[href^="/projects#project-"]').first();
    const target = (await a.getAttribute("href"))!.split("#")[1];
    await a.click();
    await expect(page.locator(`#${target}`)).toBeInViewport();
  });

  test("categories are colour-coded with a legend", async ({ page }) => {
    await page.goto("/skills");
    const legend = page.locator("[data-skill-legend] a");
    await expect(legend.first()).toBeVisible();
    const sections = page.locator("[data-skill-cat]");
    expect(await legend.count()).toBe(await sections.count());
    // every category gets its own colour
    const colours = await sections.evaluateAll((els) => els.map((e) => getComputedStyle(e).getPropertyValue("--c").trim()));
    expect(new Set(colours).size).toBe(colours.length);
    // project tool chips use the same colour as their skill category
    await page.goto("/projects");
    const chip = page.locator("[data-tool-chip]").first();
    const id = await chip.getAttribute("data-tool-chip");
    const chipColour = await chip.evaluate((e) => getComputedStyle(e).color);
    await page.goto(`/skills#tool-${id}`);
    const rowColour = await page.locator(`[data-tool="${id}"] p`).first().evaluate((e) => getComputedStyle(e).color);
    expect(chipColour).toBe(rowColour);
  });

  test("project type filter shows only that type", async ({ page }) => {
    await page.goto("/projects");
    await page.locator("[data-kind-filter] button", { hasText: "Industry" }).click();
    const visible = page.locator("[data-project]:visible");
    expect(await visible.count()).toBeGreaterThan(0);
    for (const k of await visible.evaluateAll((els) => els.map((e) => e.getAttribute("data-c")))) expect(k).toBe("work");
    await page.locator("[data-kind-filter] button", { hasText: "All" }).click();
    await expect(page.locator("[data-project]:visible")).toHaveCount(await page.locator("[data-project]").count());
  });
});

test("CV is downloadable", async ({ request }) => {
  const res = await request.get("/Vrushank_Tipnis_CV.pdf");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("pdf");
});

for (const path of PAGES) {
  test(`${path}: no horizontal overflow`, async ({ page }) => {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => Math.round(document.querySelector("[data-command]")!.getBoundingClientRect().left))).toBeGreaterThanOrEqual(0);
  });

  test(`${path}: no serious or critical axe violations`, async ({ page }) => {
    await page.goto(path);
    await skipBoot(page);
    const { violations } = await new AxeBuilder({ page }).exclude(".boot").analyze();
    const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}

test.describe("self-learning session memory", () => {
  test("times modules, counts missions, reports coverage", async ({ page }) => {
    await page.goto("/projects");
    await skipBoot(page);
    await page.locator('[data-project="agent-builder-platform"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(5200);
    await page.goto("/ask");
    await skipBoot(page);
    await expect(page.locator("[data-learned]")).toContainText("1 of 5");
    await expect(page.locator("[data-learned]")).toContainText(/Projects read\s*[1-9] of \d+/);
    await expect(page.locator("[data-coverage]")).not.toHaveText("0%");
    await command(page, "what have I seen?");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Still unseen", { timeout: 10000 });
  });

  test("returning visitor gets a recap of the last visit", async ({ page }) => {
    // A previous visit two hours ago: 5 minutes, Skills only, one mission studied.
    await page.addInitScript(() => {
      if (localStorage.getItem("vt3_sessions")) return;
      const end = Date.now() - 2 * 3600 * 1000;
      localStorage.setItem(
        "vt3_sessions",
        JSON.stringify([{ id: "sold", start: end - 300000, last: end, modules: { skills: 120000 }, missions: ["gradscope"], traces: [], commands: 0 }]),
      );
    });
    await page.goto("/ask");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Last visit was 2 hours ago, 5 minutes", { timeout: 10000 });
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("studied 1 mission");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("haven't opened Projects");
  });

  test("forget wipes sessions too", async ({ page }) => {
    await page.goto("/skills");
    await skipBoot(page);
    await page.waitForTimeout(5200);
    await page.goto("/ask");
    await skipBoot(page);
    await page.getByRole("button", { name: "Forget me" }).click();
    await expect(page.locator("[data-coverage]")).toHaveText("0%");
  });
});

test.describe("matrix transition", () => {
  test("core opens into the matrix when a module opens, and folds back", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    await expect(page.locator("[data-core]")).toHaveAttribute("data-open", "false");
    await page.goto("/research");
    await expect(page.locator("[data-core]")).toHaveAttribute("data-open", "true");
    await page.getByRole("link", { name: "Back to VT-3" }).click();
    await expect(page.locator("[data-core]")).toHaveAttribute("data-open", "false");
  });
});

test.describe("VT-3 answers questions", () => {
  test("answers from his data, links the proof, and refuses to make things up", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    await command(page, "Does he know RAG?");
    const last = page.locator('[data-msg="vt3"]').last();
    await expect(last).toContainText("RAG: yes", { timeout: 10000 });
    await expect(last.locator("[data-msg-links] a").first()).toBeVisible({ timeout: 10000 });
    await command(page, "Does he know PyTorch?");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("won't claim it", { timeout: 10000 });
    await command(page, "When does he graduate?");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Aug 2028", { timeout: 10000 });
    // a question naming a tool is not a company
    await command(page, "has he worked with LangGraph?");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("LangGraph.js: yes", { timeout: 10000 });
    await expect(page).toHaveURL(/\/ask$/);
  });

  test("answer links open the project", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    await command(page, "tell me about hermes");
    const link = page.locator('[data-msg="vt3"]').last().locator("[data-msg-links] a").first();
    await expect(link).toBeVisible({ timeout: 10000 });
    await link.click();
    await expect(page).toHaveURL(/\/projects#project-project-hermes$/);
    await expect(page.locator("#project-project-hermes")).toBeInViewport();
  });
});

test.describe("plain view and undo", () => {
  const firstShown = (page: Page) =>
    page.$$eval("[data-missions] [data-project]", (els) =>
      els
        .map((e) => [e.getAttribute("data-project"), e.getBoundingClientRect().top, e.getBoundingClientRect().left] as const)
        .sort((a, b) => a[1] - b[1] || a[2] - b[2])[0][0],
    );

  test("plain view turns tailoring off, survives reload, and turns back on", async ({ page }) => {
    await page.goto("/projects?as=researcher");
    await skipBoot(page);
    expect(await firstShown(page)).toBe("rag-ids-integrity");
    await expect(page.locator('[data-note-for="researcher"]').first()).toBeVisible();

    await page.locator("[data-plain-toggle]").click();
    await expect(page.locator("html")).toHaveAttribute("data-plain", "1");
    expect(await firstShown(page)).toBe("agent-builder-platform");
    await expect(page.locator(".vt3-note:visible")).toHaveCount(0);

    // set before first paint on the next load, and no narration on module open
    await page.goto("/projects");
    await expect(page.locator("html")).toHaveAttribute("data-plain", "1");
    expect(await firstShown(page)).toBe("agent-builder-platform");
    await page.goto("/ask");
    await expect(page.locator("[data-plain-note]")).toBeVisible();
    await page.getByRole("link", { name: /^M-04/ }).first().click().catch(() => page.goto("/research"));
    await expect(page.locator('[data-msg="vt3"]').last()).not.toContainText("Research: the papers");

    // VT-3 still answers when asked
    await command(page, "Does he know RAG?");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("RAG: yes", { timeout: 10000 });

    await command(page, "turn tailoring back on");
    await expect(page.locator("html")).not.toHaveAttribute("data-plain", "1");
    await page.goto("/projects");
    expect(await firstShown(page)).toBe("rag-ids-integrity");
  });

  test("undo reverses VT-3's last change", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    await expect(page.locator("[data-undo]")).toHaveCount(0);
    await command(page, "I'm a recruiter");
    await expect(page.locator("html")).toHaveAttribute("data-persona", "recruiter");
    await expect(page.locator("[data-undo]")).toBeVisible();
    await page.locator("[data-undo]").click();
    await expect(page.locator("html")).not.toHaveAttribute("data-persona", /.+/);
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Undone: tuned for a recruiter", { timeout: 10000 });
    await expect(page.locator("[data-undo]")).toHaveCount(0);

    // role tuning, undone by typing
    await command(page, "hiring for backend");
    await expect(page).toHaveURL(/\/projects$/);
    const inlineOrders = () => page.$$eval("[data-missions] [data-project]", (els) => els.filter((e) => (e as HTMLElement).style.order).length);
    await expect.poll(inlineOrders).toBeGreaterThan(0);
    await command(page, "undo");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Undone: tuned the projects for backend roles", { timeout: 10000 });
    await expect.poll(inlineOrders).toBe(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-persona", /.+/);
    await command(page, "undo");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Nothing to undo", { timeout: 10000 });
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

test.describe("job-description fit check", () => {
  test("sample JD: band, score, proof links, honest gaps", async ({ page }) => {
    await page.goto("/fit");
    await page.getByRole("button", { name: "Try a sample" }).click();
    const result = page.locator("[data-fit-result]");
    await expect(result).toBeVisible();
    expect(["strong", "good"]).toContain(await result.getAttribute("data-fit-result"));
    await expect(page.locator("[data-fit-score]")).toContainText(/\d+/);
    await expect(page.locator('[data-req="gap"]', { hasText: "PyTorch" })).toContainText("Not on file");
    await expect(page.locator('[data-req="proven"]').first()).toBeVisible();
    await expect(page.locator("[data-fit-facts]")).toContainText("Degree");
    const proof = page.locator('[data-req="proven"] a[href^="/projects#project-"]').first();
    const target = (await proof.getAttribute("href"))!.split("#")[1];
    await proof.click();
    await expect(page.locator(`#${target}`)).toBeInViewport();
  });

  test("pasting a job description into VT-3 runs the fit check", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    const jd = "Backend Intern, Abu Dhabi. Requirements: Node.js, MongoDB, OAuth, REST APIs, JWT. Nice to have: Kubernetes, Go. ".repeat(3);
    await page.locator("#vt3-input").evaluate((el, text) => {
      const dt = new DataTransfer();
      dt.setData("text/plain", text);
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    }, jd);
    await expect(page).toHaveURL(/\/fit$/);
    await expect(page.locator("[data-fit-result]")).toBeVisible();
    await expect(page.locator('[data-req="gap"]', { hasText: "Kubernetes" })).toBeVisible();
    await expect(page.locator("[data-fit-facts]")).toContainText("Abu Dhabi");
  });

  test("the home card links to the fit check", async ({ page }) => {
    await page.goto("/ask");
    await page.locator("[data-fit-link]").click();
    await expect(page).toHaveURL(/\/fit$/);
    await expect(page.getByRole("heading", { name: "Fit check" })).toBeVisible();
  });
});

test.describe("link previews", () => {
  test("every page has its own preview image and description", async ({ page, request }) => {
    for (const p of ["/ask", "/projects", "/experience", "/skills", "/research", "/contact"]) {
      await page.goto(p);
      const img = await page.locator('meta[property="og:image"]').getAttribute("content");
      const desc = await page.locator('meta[property="og:description"]').getAttribute("content");
      expect(img, p).toBeTruthy();
      expect(desc, p).toBeTruthy();
      expect(await page.locator('meta[name="twitter:card"]').getAttribute("content")).toBe("summary_large_image");
      const res = await request.get(new URL(img!).pathname + new URL(img!).search);
      expect(res.status(), p).toBe(200);
      expect(res.headers()["content-type"]).toContain("image/png");
    }
  });
});

test.describe("orb placement", () => {
  // Regression: the orb used to measure itself while a module page had the core scaled up,
  // then kept that size on the way home (oversized, shifted down-right).
  for (const start of ["/projects", "/ask"]) {
    test(`orb lines up with the core after starting on ${start} and going home via the VT-3 logo`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "orb is desktop-first; one viewport is enough");
      await page.goto("/ask");
      await page.evaluate(() => localStorage.setItem("vt3_booted", "1"));
      await page.goto(start);
      await page.mouse.move(400, 400);
      await page.mouse.move(420, 420);
      const canvas = page.locator("[data-core] canvas");
      const hasGl = await canvas.waitFor({ timeout: 8000 }).then(() => true, () => false);
      test.skip(!hasGl, "no WebGL in this browser");
      if (start === "/ask") {
        await page.goto("/projects");
        await page.waitForTimeout(600);
      }
      await page.getByRole("link", { name: /Personal agent of Vrushank/i }).click();
      await expect(page).toHaveURL(/\/ask$/);
      await page.waitForTimeout(800);
      const box = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
      const core = await box("[data-core]");
      const c = await box("[data-core] canvas");
      expect(Math.abs(c.width - core.width)).toBeLessThan(3);
      expect(Math.abs(c.x - core.x)).toBeLessThan(3);
      expect(Math.abs(c.y - core.y)).toBeLessThan(3);
    });
  }
});

test.describe("tailored company links", () => {
  test("/for/<slug> greets the company and pins its missions", async ({ page }) => {
    await page.goto("/for/demo-ml");
    await skipBoot(page);
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Hello, Demo Co", { timeout: 10000 });
    await expect(page.locator("[data-company]")).toContainText("ML Engineering Intern");
    await page.getByRole("link", { name: "Open the pinned missions" }).click();
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.locator('[data-project="rag-ids-integrity"] [data-pin-note]')).toBeVisible();
    await expect(page.locator('[data-project="rag-ids-integrity"] [data-pin-note]')).toContainText("Pinned for Demo Co");
    const first = await page.$$eval("[data-project]", (els) =>
      els
        .map((e) => [e.getAttribute("data-project"), e.getBoundingClientRect().top, e.getBoundingClientRect().left] as const)
        .sort((a, b) => a[1] - b[1] || a[2] - b[2])[0][0],
    );
    expect(first).toBe("rag-ids-integrity");
  });

  test("unknown slugs show not found", async ({ page }) => {
    await page.goto("/for/nobody-here");
    await expect(page.getByText("could not be found")).toBeVisible();
    await expect(page.locator("[data-company]")).toHaveCount(0);
  });
});

test.describe("LinkedIn visitors", () => {
  test("greets LinkedIn traffic and routes a known company to its briefing", async ({ page }) => {
    await page.goto("/ask", { referer: "https://www.linkedin.com/feed/" });
    await skipBoot(page);
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("visitor from LinkedIn", { timeout: 10000 });
    await command(page, "I'm from Demo Co");
    await expect(page).toHaveURL(/\/for\/demo-ml$/);
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Hello, Demo Co", { timeout: 10000 });
  });

  test("unknown company: asks for the role, then tunes to it", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    await command(page, "I'm from Initech");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Which role are you hiring for", { timeout: 10000 });
    await command(page, "hiring for backend");
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Tuning for backend roles", { timeout: 10000 });
    const first = await page.$$eval("[data-project]", (els) =>
      els
        .map((e) => [e.getAttribute("data-project"), e.getBoundingClientRect().top, e.getBoundingClientRect().left] as const)
        .sort((a, b) => a[1] - b[1] || a[2] - b[2])[0][0],
    );
    expect(first).toBe("enterprise-sso");
  });
});

test.describe("anonymous analytics + dashboard", () => {
  test("event sink validates strictly", async ({ request }) => {
    expect((await request.post("/api/t", { data: "not json" })).status()).toBe(400);
    expect((await request.post("/api/t", { data: JSON.stringify({ t: "visit", src: "evil.com", dev: "desktop" }) })).status()).toBe(400);
    expect((await request.post("/api/t", { data: JSON.stringify({ t: "mission", id: "<script>" }) })).status()).toBe(400);
    expect((await request.post("/api/t", { data: JSON.stringify({ t: "cv" }) })).status()).toBe(204);
  });

  test("visits are counted and shown on the dashboard", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("vt3_analytics_test", "1"));
    await signInOwner(page);
    await page.goto("/admin?days=7");
    const before = Number(await page.locator('[data-stat="Visits"]').textContent());
    await page.goto("/research");
    await skipBoot(page);
    await command(page, "I'm a recruiter");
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
    for (const path of ["/", "/projects", "/contact"]) {
      await page.goto(path);
      expect(await page.locator('a[href*="admin"]').count()).toBe(0);
    }
  });

  test("module pages take the full screen", async ({ page }) => {
    await page.goto("/projects");
    await skipBoot(page);
    await expect(page.locator("[data-scan]")).toBeHidden();
    await expect(page.getByRole("navigation", { name: "Modules list" })).toBeHidden();
    await page.getByRole("navigation", { name: "Modules" }).first().getByRole("link", { name: "Skills" }).click();
    await expect(page).toHaveURL(/\/skills$/);
    await expect(page.locator("[data-panel]").getByRole("heading", { level: 2, name: "Skills" })).toBeVisible();
  });

  test("going back from a module restores the home layout (link and browser back)", async ({ page }) => {
    await page.goto("/ask");
    await skipBoot(page);
    await page.goto("/projects");
    await page.mouse.wheel(0, 1500);
    await page.getByRole("link", { name: "Back to VT-3" }).click();
    await expect(page).toHaveURL(/\/ask$/);
    await expect(page.locator("[data-scan]")).toBeVisible();
    await expect(page.locator("html")).not.toHaveAttribute("data-module", /.*/);
    await page.goto("/skills");
    await page.goBack();
    await expect(page.locator("[data-scan]")).toBeVisible();
  });

  test("no visible scrollbars", async ({ page }) => {
    await page.goto("/projects");
    expect(await page.evaluate(() => innerWidth - document.documentElement.clientWidth)).toBe(0);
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
    await page.goto("/research");
    await skipBoot(page);
    await page.waitForTimeout(1500);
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

  test("no CSP violations or console errors on any page", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(e.message));
    for (const p of ["/ask", "/projects", "/experience", "/skills", "/research", "/contact", "/admin"]) {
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

  test("inherited object keys are not company pages", async ({ page }) => {
    for (const s of ["constructor", "__proto__", "toString"]) {
      await page.goto(`/for/${s}`);
      await expect(page.getByText("could not be found")).toBeVisible();
    }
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

  test("corrupted local memory does not break the page", async ({ page }) => {
    await page.goto("/ask");
    await page.evaluate(() => {
      localStorage.setItem("vt3_profile", JSON.stringify({ persona: "__proto__", viewed: "nope", interests: 5 }));
      localStorage.setItem("vt3_sessions", JSON.stringify([{ id: 1 }, "x", null]));
      localStorage.setItem("vt3_company", JSON.stringify({ slug: "x", pin: "bad" }));
      localStorage.setItem("vt3_role", "sales");
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/projects");
    await expect(page.locator("[data-project]").first()).toBeVisible();
    await page.goto("/ask");
    await expect(page.locator("#vt3-input")).toBeVisible();
    expect(errors).toEqual([]);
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
